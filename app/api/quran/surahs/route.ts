import { asc } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { quranSurahs } from '@/lib/db/schema'

const cacheHeaders = { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' }

export async function GET() {
  try {
    const surahs = await db.select({
      number: quranSurahs.number,
      name: quranSurahs.name,
      englishName: quranSurahs.englishName,
      englishNameTranslation: quranSurahs.englishNameTranslation,
      numberOfAyahs: quranSurahs.numberOfAyahs,
      revelationType: quranSurahs.revelationType,
    }).from(quranSurahs).orderBy(asc(quranSurahs.number))
    if (surahs.length === 114) return NextResponse.json(surahs, { headers: cacheHeaders })
  } catch {
    // Use the verified public source when the database is unavailable.
  }

  try {
    const response = await fetch('https://api.alquran.cloud/v1/surah', { next: { revalidate: 86400 } })
    if (!response.ok) throw new Error('Quran source unavailable')
    const payload = await response.json()
    return NextResponse.json(payload.data, { headers: cacheHeaders })
  } catch {
    return NextResponse.json({ error: 'Unable to load the verified surah index right now.' }, { status: 503 })
  }
}
