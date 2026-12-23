import { asc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { quranAyahs, quranSurahs } from '@/lib/db/schema'
import { isQuranReciter, isQuranTranslation } from '@/lib/quran/catalog'

const cacheHeaders = { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' }

export async function GET(request: Request, context: { params: Promise<{ surah: string }> }) {
  const { surah } = await context.params
  const number = Number(surah)
  const edition = new URL(request.url).searchParams.get('edition')
  if (!Number.isInteger(number) || number < 1 || number > 114) {
    return NextResponse.json({ error: 'Surah number must be between 1 and 114.' }, { status: 400 })
  }
  if (edition && !isQuranTranslation(edition) && !isQuranReciter(edition)) {
    return NextResponse.json({ error: 'Unsupported Quran edition.' }, { status: 400 })
  }

  if (!edition) {
    try {
      const [surahData] = await db.select().from(quranSurahs).where(eq(quranSurahs.number, number)).limit(1)
      const ayahs = await db.select().from(quranAyahs)
        .where(eq(quranAyahs.surahNumber, number))
        .orderBy(asc(quranAyahs.ayahNumber))
      if (surahData && ayahs.length === surahData.numberOfAyahs) {
        return NextResponse.json({
          ...surahData,
          ayahs: ayahs.map(ayah => ({
            number: ayah.globalNumber,
            numberInSurah: ayah.ayahNumber,
            text: ayah.textUthmani,
            page: ayah.page,
            juz: ayah.juz,
            hizbQuarter: ayah.hizbQuarter,
            sajda: ayah.sajda,
          })),
        }, { headers: cacheHeaders })
      }
    } catch {
      // Fall back to the verified public source if the catalog is unavailable.
    }
  }

  try {
    const source = edition
      ? `https://api.alquran.cloud/v1/surah/${number}/${encodeURIComponent(edition)}`
      : `https://api.alquran.cloud/v1/surah/${number}`
    const response = await fetch(source, { next: { revalidate: 86400 } })
    if (!response.ok) throw new Error('Quran source unavailable')
    const payload = await response.json()
    return NextResponse.json(payload.data, { headers: cacheHeaders })
  } catch {
    return NextResponse.json({ error: 'Unable to load this Quran edition right now.' }, { status: 503 })
  }
}
