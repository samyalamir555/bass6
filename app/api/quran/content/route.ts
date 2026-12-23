import { and, desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { quranContentItems } from '@/lib/db/schema'
import { isQuranContentCategory } from '@/lib/quran/content'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const language = url.searchParams.get('language') === 'en' ? 'en' : 'ar'
  const category = url.searchParams.get('category')
  const requestedLimit = Number(url.searchParams.get('limit') ?? 24)
  const limit = Number.isInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 50) : 24

  if (category && !isQuranContentCategory(category)) {
    return NextResponse.json({ error: 'Unknown Quran content category.' }, { status: 400 })
  }

  try {
    const filters = [
      eq(quranContentItems.status, 'published'),
      eq(quranContentItems.language, language),
      ...(category ? [eq(quranContentItems.category, category)] : []),
    ]
    const items = await db.select({
      id: quranContentItems.id,
      slug: quranContentItems.slug,
      category: quranContentItems.category,
      language: quranContentItems.language,
      title: quranContentItems.title,
      body: quranContentItems.body,
      source: quranContentItems.source,
      sourceUrl: quranContentItems.sourceUrl,
      surahNumber: quranContentItems.surahNumber,
      ayahNumber: quranContentItems.ayahNumber,
      updatedAt: quranContentItems.updatedAt,
    }).from(quranContentItems)
      .where(and(...filters))
      .orderBy(desc(quranContentItems.updatedAt))
      .limit(limit)

    return NextResponse.json({ items }, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' },
    })
  } catch {
    return NextResponse.json({ error: 'Unable to load Quran study content right now.' }, { status: 503 })
  }
}
