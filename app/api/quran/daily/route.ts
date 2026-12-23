import { NextResponse } from 'next/server'
import { isQuranTranslation } from '@/lib/quran/catalog'

const TOTAL_AYAHS = 6236

export async function GET(request: Request) {
  const edition = new URL(request.url).searchParams.get('edition') ?? 'en.sahih'
  if (!isQuranTranslation(edition)) return NextResponse.json({ error: 'Unsupported translation edition.' }, { status: 400 })

  const today = new Date().toISOString().slice(0, 10)
  const [year, month, day] = today.split('-').map(Number)
  const dayNumber = Math.floor(Date.UTC(year, month - 1, day) / 86_400_000)
  const ayahNumber = (dayNumber % TOTAL_AYAHS) + 1

  try {
    const [arabicResponse, translationResponse] = await Promise.all([
      fetch(`https://api.alquran.cloud/v1/ayah/${ayahNumber}`, { next: { revalidate: 86400 } }),
      fetch(`https://api.alquran.cloud/v1/ayah/${ayahNumber}/${encodeURIComponent(edition)}`, { next: { revalidate: 86400 } }),
    ])
    if (!arabicResponse.ok || !translationResponse.ok) throw new Error('Quran source unavailable')
    const [arabicPayload, translationPayload] = await Promise.all([arabicResponse.json(), translationResponse.json()])
    return NextResponse.json({
      ...arabicPayload.data,
      translation: translationPayload.data.text,
      translationSource: translationPayload.data.edition.englishName,
    }, { headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' } })
  } catch {
    return NextResponse.json({ error: 'Unable to load the daily ayah right now.' }, { status: 503 })
  }
}
