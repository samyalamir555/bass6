import { and, asc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { quranAyahs, quranSurahs } from '@/lib/db/schema'
import { isQuranTranslation } from '@/lib/quran/catalog'

const cacheHeaders = { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' }

export async function GET(request: Request, context: { params: Promise<{ page: string }> }) {
  const { page } = await context.params
  const number = Number(page)
  const edition = new URL(request.url).searchParams.get('edition') ?? 'quran-uthmani'
  if (!Number.isInteger(number) || number < 1 || number > 604) {
    return NextResponse.json({ error: 'Page number must be between 1 and 604.' }, { status: 400 })
  }
  if (edition !== 'quran-uthmani' && !isQuranTranslation(edition)) {
    return NextResponse.json({ error: 'Unsupported Quran edition.' }, { status: 400 })
  }

  if (edition === 'quran-uthmani') {
    try {
      const rows = await db.select({
        number: quranAyahs.globalNumber,
        numberInSurah: quranAyahs.ayahNumber,
        text: quranAyahs.textUthmani,
        page: quranAyahs.page,
        juz: quranAyahs.juz,
        hizbQuarter: quranAyahs.hizbQuarter,
        sajda: quranAyahs.sajda,
        surahNumber: quranSurahs.number,
        surahName: quranSurahs.name,
        englishName: quranSurahs.englishName,
        englishNameTranslation: quranSurahs.englishNameTranslation,
        numberOfAyahs: quranSurahs.numberOfAyahs,
        revelationType: quranSurahs.revelationType,
      }).from(quranAyahs)
        .innerJoin(quranSurahs, eq(quranAyahs.surahNumber, quranSurahs.number))
        .where(and(eq(quranAyahs.page, number)))
        .orderBy(asc(quranAyahs.globalNumber))

      if (rows.length) {
        return NextResponse.json({
          number,
          ayahs: rows.map(ayah => ({
            number: ayah.number,
            numberInSurah: ayah.numberInSurah,
            text: ayah.text,
            page: ayah.page,
            juz: ayah.juz,
            hizbQuarter: ayah.hizbQuarter,
            sajda: ayah.sajda,
            surah: {
              number: ayah.surahNumber,
              name: ayah.surahName,
              englishName: ayah.englishName,
              englishNameTranslation: ayah.englishNameTranslation,
              numberOfAyahs: ayah.numberOfAyahs,
              revelationType: ayah.revelationType,
            },
          })),
        }, { headers: cacheHeaders })
      }
    } catch {
      // Fall back to the verified public source if the catalog is unavailable.
    }
  }

  try {
    const response = await fetch(`https://api.alquran.cloud/v1/page/${number}/${encodeURIComponent(edition)}`, { next: { revalidate: 86400 } })
    if (!response.ok) throw new Error('Quran source unavailable')
    const payload = await response.json()
    return NextResponse.json(payload.data, { headers: cacheHeaders })
  } catch {
    return NextResponse.json({ error: 'Unable to load this Quran page right now.' }, { status: 503 })
  }
}
