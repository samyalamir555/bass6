import { NextResponse } from 'next/server'

const CITIES: Record<string, { city: string; country: string }> = {
  Tripoli: { city: 'Tripoli', country: 'Libya' },
  Cairo: { city: 'Cairo', country: 'Egypt' },
  Benghazi: { city: 'Benghazi', country: 'Libya' },
  Riyadh: { city: 'Riyadh', country: 'Saudi Arabia' },
  Makkah: { city: 'Mecca', country: 'Saudi Arabia' },
}

export async function GET(request: Request) {
  const requestedCity = new URL(request.url).searchParams.get('city') ?? 'Tripoli'
  const place = CITIES[requestedCity]
  if (!place) return NextResponse.json({ error: 'مدينة غير مدعومة' }, { status: 400 })

  try {
    const [surahResponse, prayerResponse] = await Promise.all([
      fetch('https://api.alquran.cloud/v1/surah', { next: { revalidate: 86400 } }),
      fetch(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(place.city)}&country=${encodeURIComponent(place.country)}&method=3`, { next: { revalidate: 1800 } }),
    ])

    if (!surahResponse.ok || !prayerResponse.ok) throw new Error('مصدر البيانات غير متاح')
    const [surahPayload, prayerPayload] = await Promise.all([surahResponse.json(), prayerResponse.json()])
    return NextResponse.json({
      surahs: surahPayload.data.map((surah: { number: number; name: string; englishName: string; numberOfAyahs: number; revelationType: string }) => ({
        number: surah.number,
        name: surah.name,
        englishName: surah.englishName,
        numberOfAyahs: surah.numberOfAyahs,
        revelationType: surah.revelationType,
      })),
      timings: prayerPayload.data.timings,
      timezone: prayerPayload.data.meta?.timezone ?? 'Africa/Tripoli',
      date: prayerPayload.data.date?.hijri?.date,
      city: requestedCity,
    }, { headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' } })
  } catch {
    return NextResponse.json({ error: 'تعذر جلب البيانات الآن. حاول تحديث الصفحة بعد قليل.' }, { status: 503 })
  }
}
