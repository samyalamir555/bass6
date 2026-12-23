import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { quranTafsirs as quranTafsirCatalog } from '@/lib/db/schema'
import { quranTafsirs as fallbackTafsirs } from '@/lib/quran/catalog'

function toPlainText(value: string) {
  return value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h[1-6]|li|div|blockquote)>/gi, '\n\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n/g, '\n\n')
    .trim()
}

export async function GET(request: Request, context: { params: Promise<{ ayah: string }> }) {
  const { ayah } = await context.params
  const number = Number(ayah)
  const edition = new URL(request.url).searchParams.get('edition') ?? 'ar.muyassar'
  if (!Number.isInteger(number) || number < 1 || number > 6236) {
    return NextResponse.json({ error: 'Ayah number must be between 1 and 6236.' }, { status: 400 })
  }

  let tafsir: { identifier: string; resourceId: number; name: string; source: string; sourceUrl: string } | undefined
  try {
    const [storedTafsir] = await db.select({
      identifier: quranTafsirCatalog.identifier,
      resourceId: quranTafsirCatalog.resourceId,
      name: quranTafsirCatalog.name,
      source: quranTafsirCatalog.source,
      sourceUrl: quranTafsirCatalog.sourceUrl,
    }).from(quranTafsirCatalog)
      .where(and(eq(quranTafsirCatalog.identifier, edition), eq(quranTafsirCatalog.isActive, true)))
      .limit(1)
    tafsir = storedTafsir
  } catch {
    // Use the curated source catalog when the database is unavailable.
  }
  if (!tafsir) {
    const fallback = fallbackTafsirs.find(item => item.identifier === edition)
    if (fallback) tafsir = { ...fallback, sourceUrl: `https://quran.com/tafsirs/${fallback.resourceId}` }
  }
  if (!tafsir) return NextResponse.json({ error: 'Unsupported tafsir edition.' }, { status: 400 })

  try {
    const response = await fetch(`https://api.quran.com/api/v4/tafsirs/${tafsir.resourceId}/by_ayah/${number}`, { next: { revalidate: 86400 } })
    if (!response.ok) throw new Error('Tafsir source unavailable')
    const payload = await response.json()
    const text = typeof payload.tafsir?.text === 'string' ? toPlainText(payload.tafsir.text) : ''
    if (!text) throw new Error('Tafsir text is empty')
    return NextResponse.json({
      text: text.slice(0, 8000),
      source: payload.tafsir.resource_name || tafsir.name,
      sourceUrl: `https://quran.com/tafsirs/${tafsir.resourceId}`,
      isExcerpt: text.length > 8000,
    }, { headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' } })
  } catch {
    return NextResponse.json({ error: 'Unable to load this verified tafsir right now.' }, { status: 503 })
  }
}
