import { randomUUID } from 'node:crypto'
import { and, desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { quranContentItems, quranSurahs } from '@/lib/db/schema'
import { getQuranAdminContext } from '@/lib/quran/admin'
import { isQuranContentCategory } from '@/lib/quran/content'

type ContentStatus = 'draft' | 'reviewed' | 'published'

type ContentInput = {
  id: string | null
  category: string
  language: string
  title: string
  body: string
  source: string
  sourceUrl: string | null
  status: ContentStatus
  surahNumber: number | null
  ayahNumber: number | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function boundedText(value: unknown, maxLength: number) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

function parseIntegerOrNull(value: unknown, min: number, max: number) {
  if (value === null || value === undefined || value === '') return null
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : Number.NaN
}

function parseContent(value: unknown): ContentInput | null {
  if (!isRecord(value)) return null
  const id = typeof value.id === 'string' && value.id.length <= 80 ? value.id : null
  const category = typeof value.category === 'string' ? value.category : ''
  const language = value.language === 'en' ? 'en' : value.language === 'ar' ? 'ar' : ''
  const title = boundedText(value.title, 160)
  const body = boundedText(value.body, 12000)
  const source = boundedText(value.source, 240)
  const rawSourceUrl = boundedText(value.sourceUrl, 1000)
  const sourceUrl = rawSourceUrl || null
  const status = value.status === 'published' || value.status === 'reviewed' ? value.status : value.status === 'draft' ? 'draft' : null
  const surahNumber = parseIntegerOrNull(value.surahNumber, 1, 114)
  const ayahNumber = parseIntegerOrNull(value.ayahNumber, 1, 286)

  if (!isQuranContentCategory(category) || !language || !title || !body || !source || !status || Number.isNaN(surahNumber) || Number.isNaN(ayahNumber)) return null
  if (ayahNumber !== null && surahNumber === null) return null
  if (status === 'published' && !sourceUrl) return null
  if (sourceUrl) {
    try {
      if (new URL(sourceUrl).protocol !== 'https:') return null
    } catch {
      return null
    }
  }

  return { id, category, language, title, body, source, sourceUrl, status, surahNumber, ayahNumber }
}

function makeSlug(title: string) {
  const readable = title.toLocaleLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 80)
  return `${readable || 'quran-content'}-${randomUUID().slice(0, 8)}`
}

export async function GET() {
  const { user, authorized } = await getQuranAdminContext()
  if (!user) return NextResponse.json({ error: 'Sign in to manage Quran content.' }, { status: 401 })
  if (!authorized) return NextResponse.json({ error: 'You are not authorized to manage Quran content.' }, { status: 403 })

  const items = await db.select().from(quranContentItems).orderBy(desc(quranContentItems.updatedAt)).limit(250)
  return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request) {
  const { user, authorized } = await getQuranAdminContext()
  if (!user) return NextResponse.json({ error: 'Sign in to manage Quran content.' }, { status: 401 })
  if (!authorized) return NextResponse.json({ error: 'You are not authorized to manage Quran content.' }, { status: 403 })

  const input = parseContent(await request.json().catch(() => null))
  if (!input) return NextResponse.json({ error: 'أكمل البيانات المطلوبة، وأضف رابط مصدر HTTPS قبل النشر.' }, { status: 400 })

  if (input.surahNumber !== null) {
    const [surah] = await db.select({ numberOfAyahs: quranSurahs.numberOfAyahs })
      .from(quranSurahs)
      .where(eq(quranSurahs.number, input.surahNumber))
      .limit(1)
    if (!surah || (input.ayahNumber !== null && input.ayahNumber > surah.numberOfAyahs)) {
      return NextResponse.json({ error: 'مرجع السورة أو الآية غير صحيح.' }, { status: 400 })
    }
  }

  const now = new Date()
  const values = {
    category: input.category,
    language: input.language,
    title: input.title,
    body: input.body,
    source: input.source,
    sourceUrl: input.sourceUrl,
    status: input.status,
    surahNumber: input.surahNumber,
    ayahNumber: input.ayahNumber,
    updatedBy: user.id,
    updatedAt: now,
    publishedAt: input.status === 'published' ? now : null,
  }

  if (input.id) {
    const [existing] = await db.select({ id: quranContentItems.id })
      .from(quranContentItems)
      .where(eq(quranContentItems.id, input.id))
      .limit(1)
    if (!existing) return NextResponse.json({ error: 'المحتوى المطلوب غير موجود.' }, { status: 404 })
    await db.update(quranContentItems).set(values).where(eq(quranContentItems.id, input.id))
    return NextResponse.json({ ok: true, id: input.id })
  }

  const id = randomUUID()
  await db.insert(quranContentItems).values({
    id,
    slug: makeSlug(input.title),
    ...values,
    createdBy: user.id,
    createdAt: now,
  })
  return NextResponse.json({ ok: true, id }, { status: 201 })
}

export async function DELETE(request: Request) {
  const { user, authorized } = await getQuranAdminContext()
  if (!user) return NextResponse.json({ error: 'Sign in to manage Quran content.' }, { status: 401 })
  if (!authorized) return NextResponse.json({ error: 'You are not authorized to manage Quran content.' }, { status: 403 })

  const body: unknown = await request.json().catch(() => null)
  const id = isRecord(body) && typeof body.id === 'string' && body.id.length <= 80 ? body.id : null
  if (!id) return NextResponse.json({ error: 'Invalid content item.' }, { status: 400 })

  await db.delete(quranContentItems).where(and(eq(quranContentItems.id, id)))
  return NextResponse.json({ ok: true })
}
