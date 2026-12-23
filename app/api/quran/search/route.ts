import { NextResponse } from 'next/server'
import { isQuranTranslation } from '@/lib/quran/catalog'

type QuranMatch = { number: number; numberInSurah: number; text: string; surah: { number: number; name: string; englishName: string; englishNameTranslation: string; numberOfAyahs: number; revelationType: string } }

const colloquialAliases: Record<string, string[]> = {
  فلوس: ['مال', 'رزق'],
  مصاري: ['مال', 'رزق'],
  ماما: ['والدين', 'أم'],
  بابا: ['والدين', 'أب'],
  عايز: ['يريد', 'يشاء'],
  خايف: ['خوف', 'يخاف'],
  مبسوط: ['فرح', 'سرور'],
}

function normalizeArabic(value: string) {
  return value.normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('ar')
}

function latinDigits(value: string) {
  return value.replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
}

async function fetchJson(path: string) {
  const response = await fetch(`https://api.alquran.cloud/v1${path}`, { next: { revalidate: 3600 } })
  if (!response.ok) throw new Error('Quran source unavailable')
  return response.json()
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const rawQuery = url.searchParams.get('q')?.trim() ?? ''
  const query = latinDigits(rawQuery)
  const edition = url.searchParams.get('edition') ?? 'quran-uthmani'
  if (query.length < 2 || query.length > 80) {
    return NextResponse.json({ error: 'Search text must be between 2 and 80 characters.' }, { status: 400 })
  }
  if (edition !== 'quran-uthmani' && !isQuranTranslation(edition)) {
    return NextResponse.json({ error: 'Unsupported Quran edition.' }, { status: 400 })
  }

  try {
    const reference = query.match(/^(\d{1,3})\s*[:：/.-]\s*(\d{1,3})$/)
    const surahContext = Number(url.searchParams.get('surah'))
    const verseNumber = /^\d{1,3}$/.test(query) ? Number(query) : null
    if (reference || (verseNumber && Number.isInteger(surahContext) && surahContext >= 1 && surahContext <= 114)) {
      const targetSurah = reference ? Number(reference[1]) : surahContext
      const targetAyah = reference ? Number(reference[2]) : verseNumber
      if (targetAyah === null || targetSurah < 1 || targetSurah > 114 || targetAyah < 1 || targetAyah > 286) {
        return NextResponse.json({ error: 'Invalid Quran reference.' }, { status: 400 })
      }
      const payload = await fetchJson(`/ayah/${targetSurah}:${targetAyah}/${encodeURIComponent(edition)}`)
      const ayah = payload.data as QuranMatch | undefined
      return NextResponse.json(ayah ? [ayah] : [], { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } })
    }

    const searchTerms = [...new Set([normalizeArabic(query), ...(colloquialAliases[normalizeArabic(query)] ?? [])])].slice(0, 4)
    const [surahPayload, ...searchPayloads] = await Promise.all([
      fetchJson('/surah'),
      ...searchTerms.map(term => fetchJson(`/search/${encodeURIComponent(term)}/all/${encodeURIComponent(edition)}`).catch(() => ({ data: { matches: [] } }))),
    ])
    const normalizedQuery = normalizeArabic(query)
    const matchingSurah = (surahPayload.data ?? []).find((surah: { name: string; englishName: string; englishNameTranslation: string; number: number }) =>
      [surah.name, surah.englishName, surah.englishNameTranslation, String(surah.number)].some(name => {
        const normalizedName = normalizeArabic(name)
        return normalizedName === normalizedQuery || normalizedName.endsWith(` ${normalizedQuery}`)
      }),
    )

    const matches = new Map<number, QuranMatch>()
    for (const payload of searchPayloads) {
      for (const match of (payload.data?.matches ?? []) as QuranMatch[]) matches.set(match.number, match)
    }
    if (matchingSurah && matches.size === 0) {
      const payload = await fetchJson(`/ayah/${matchingSurah.number}:1/${encodeURIComponent(edition)}`)
      if (payload.data) matches.set(payload.data.number, payload.data as QuranMatch)
    }
    return NextResponse.json([...matches.values()].slice(0, 100), {
      headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
    })
  } catch {
    return NextResponse.json({ error: 'Unable to search the Quran right now.' }, { status: 503 })
  }
}
