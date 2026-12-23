import { createHash, randomUUID } from 'node:crypto'
import { and, desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { adhkarCategories, adhkarItems } from '@/lib/db/schema'
import { getQuranAdminContext } from '@/lib/quran/admin'
import { normalizeAdhkarSearch } from '@/lib/adhkar/search'

const contentStatuses = ['draft', 'reviewed', 'published'] as const

type AdhkarInput = {
  id: string | null
  categorySlug: string
  itemType: 'dhikr' | 'dua'
  title: string
  arabicText: string
  repeatCount: number | null
  source: string
  sourceUrl: string | null
  hadithGrade: string | null
  explanation: string | null
  virtue: string | null
  audioUrl: string | null
  status: typeof contentStatuses[number]
  sortOrder: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function boundedText(value: unknown, maxLength: number) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

function httpsUrl(value: unknown, maxLength: number) {
  const text = boundedText(value, maxLength)
  if (!text) return null
  try {
    const url = new URL(text)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    return url.toString()
  } catch {
    return null
  }
}

function parseInput(value: unknown): AdhkarInput | null {
  if (!isRecord(value)) return null
  const id = typeof value.id === 'string' && value.id.length <= 80 ? value.id : null
  const categorySlug = typeof value.categorySlug === 'string' ? value.categorySlug : ''
  const itemType = value.itemType === 'dhikr' || value.itemType === 'dua' ? value.itemType : null
  const title = boundedText(value.title, 160)
  const arabicText = boundedText(value.arabicText, 20000)
  const source = boundedText(value.source, 240)
  const rawSourceUrl = boundedText(value.sourceUrl, 1000)
  const sourceUrl = rawSourceUrl ? httpsUrl(rawSourceUrl, 1000) : null
  const hadithGrade = boundedText(value.hadithGrade, 160) || null
  const explanation = boundedText(value.explanation, 4000) || null
  const virtue = boundedText(value.virtue, 4000) || null
  const audioUrlText = boundedText(value.audioUrl, 1000)
  const audioUrl = audioUrlText ? httpsUrl(audioUrlText, 1000) : null
  const status = contentStatuses.find(candidate => candidate === value.status) ?? null
  const repeatCount = value.repeatCount === null || value.repeatCount === '' || value.repeatCount === undefined
    ? null
    : typeof value.repeatCount === 'number' && Number.isInteger(value.repeatCount) && value.repeatCount > 0 && value.repeatCount <= 1000
      ? value.repeatCount
      : Number.NaN
  const sortOrder = typeof value.sortOrder === 'number' && Number.isInteger(value.sortOrder) && value.sortOrder >= 0 && value.sortOrder <= 100000 ? value.sortOrder : 0

  if (!categorySlug || !itemType || !title || !arabicText || !normalizeAdhkarSearch(arabicText) || !source || !status) return null
  if (Number.isNaN(repeatCount) || (rawSourceUrl && !sourceUrl) || (audioUrlText && !audioUrl)) return null
  if (status === 'published' && !sourceUrl) return null
  return { id, categorySlug, itemType, title, arabicText, repeatCount, source, sourceUrl, hadithGrade, explanation, virtue, audioUrl, status, sortOrder }
}

export async function GET() {
  const { user, authorized } = await getQuranAdminContext()
  if (!user) return NextResponse.json({ error: 'سجّل الدخول لإدارة محتوى الأذكار.' }, { status: 401 })
  if (!authorized) return NextResponse.json({ error: 'لا تملك صلاحية إدارة محتوى الأذكار.' }, { status: 403 })

  const [categories, items] = await Promise.all([
    db.select().from(adhkarCategories).orderBy(adhkarCategories.groupSlug, adhkarCategories.sortOrder, adhkarCategories.label),
    db.select().from(adhkarItems).orderBy(desc(adhkarItems.updatedAt)).limit(500),
  ])
  return NextResponse.json({ categories, items }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request) {
  const { user, authorized } = await getQuranAdminContext()
  if (!user) return NextResponse.json({ error: 'سجّل الدخول لإدارة محتوى الأذكار.' }, { status: 401 })
  if (!authorized) return NextResponse.json({ error: 'لا تملك صلاحية إدارة محتوى الأذكار.' }, { status: 403 })

  const input = parseInput(await request.json().catch(() => null))
  if (!input) return NextResponse.json({ error: 'أكمل الحقول المطلوبة، وأضف رابط مصدر HTTPS قبل النشر.' }, { status: 400 })

  const [category] = await db.select({ slug: adhkarCategories.slug }).from(adhkarCategories)
    .where(and(eq(adhkarCategories.slug, input.categorySlug), eq(adhkarCategories.isActive, true))).limit(1)
  if (!category) return NextResponse.json({ error: 'التصنيف المحدد غير متاح.' }, { status: 400 })

  const plainText = normalizeAdhkarSearch(input.arabicText)
  const [duplicate] = await db.select({ id: adhkarItems.id }).from(adhkarItems)
    .where(eq(adhkarItems.plainText, plainText)).limit(1)
  if (duplicate && duplicate.id !== input.id) return NextResponse.json({ error: 'هذا النص موجود مسبقًا؛ لم تتم إضافة نسخة مكررة.' }, { status: 409 })

  const now = new Date()
  const values = {
    categorySlug: input.categorySlug,
    itemType: input.itemType,
    title: input.title,
    arabicText: input.arabicText,
    plainText,
    repeatCount: input.repeatCount,
    source: input.source,
    sourceUrl: input.sourceUrl,
    hadithGrade: input.hadithGrade,
    explanation: input.explanation,
    virtue: input.virtue,
    audioUrl: input.audioUrl,
    status: input.status,
    sortOrder: input.sortOrder,
    updatedBy: user.id,
    updatedAt: now,
  }

  if (input.id) {
    const [existing] = await db.select({ id: adhkarItems.id }).from(adhkarItems).where(eq(adhkarItems.id, input.id)).limit(1)
    if (!existing) return NextResponse.json({ error: 'العنصر المطلوب غير موجود.' }, { status: 404 })
    await db.update(adhkarItems).set(values).where(eq(adhkarItems.id, input.id))
    return NextResponse.json({ ok: true, id: input.id })
  }

  const id = randomUUID()
  const contentKey = `manual:${createHash('sha256').update(plainText).digest('hex')}`
  await db.insert(adhkarItems).values({
    id,
    contentKey,
    ...values,
    createdBy: user.id,
    createdAt: now,
  })
  return NextResponse.json({ ok: true, id }, { status: 201 })
}

export async function DELETE(request: Request) {
  const { user, authorized } = await getQuranAdminContext()
  if (!user) return NextResponse.json({ error: 'سجّل الدخول لإدارة محتوى الأذكار.' }, { status: 401 })
  if (!authorized) return NextResponse.json({ error: 'لا تملك صلاحية إدارة محتوى الأذكار.' }, { status: 403 })

  const body: unknown = await request.json().catch(() => null)
  const id = isRecord(body) && typeof body.id === 'string' && body.id.length <= 80 ? body.id : null
  if (!id) return NextResponse.json({ error: 'العنصر المحدد غير صالح.' }, { status: 400 })

  await db.delete(adhkarItems).where(eq(adhkarItems.id, id))
  return NextResponse.json({ ok: true })
}
