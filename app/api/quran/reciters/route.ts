import { asc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { quranReciters } from '@/lib/db/schema'
import { quranReciters as fallbackReciters } from '@/lib/quran/catalog'

export async function GET() {
  try {
    const reciters = await db.select({
      identifier: quranReciters.identifier,
      name: quranReciters.name,
      englishName: quranReciters.englishName,
    }).from(quranReciters)
      .where(eq(quranReciters.isActive, true))
      .orderBy(asc(quranReciters.sortOrder))

    const available = fallbackReciters.map(fallback => reciters.find(reciter => reciter.identifier === fallback.identifier) ?? fallback)
    return NextResponse.json(available, {
      headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
    })
  } catch {
    return NextResponse.json(fallbackReciters, {
      headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
    })
  }
}
