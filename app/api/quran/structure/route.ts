import { NextResponse } from 'next/server'

type AyahReference = { surah: number; ayah: number }
type SurahReference = AyahReference & { number: number; name: string; englishName: string; numberOfAyahs: number }
type ReferenceCollection = { references: Record<string, AyahReference> }

export async function GET() {
  try {
    const response = await fetch('https://api.alquran.cloud/v1/meta', { next: { revalidate: 86400 } })
    if (!response.ok) throw new Error('Quran metadata unavailable')
    const payload = await response.json()
    const meta = payload.data as {
      ayahs: { count: number }
      surahs: { references: Record<string, SurahReference> }
      juzs: ReferenceCollection
      pages: ReferenceCollection
      hizbQuarters: ReferenceCollection
    }

    const surahs = Object.values(meta.surahs.references).sort((a, b) => a.number - b.number)
    const totalAyahs = meta.ayahs.count
    const absolutePosition = (reference: AyahReference) => {
      const surah = surahs.find(item => item.number === reference.surah)
      if (!surah || reference.ayah < 1 || reference.ayah > surah.numberOfAyahs) return null
      return surahs.filter(item => item.number < reference.surah).reduce((sum, item) => sum + item.numberOfAyahs, 0) + reference.ayah
    }
    const referenceAt = (position: number): AyahReference => {
      let remaining = Math.min(Math.max(position, 1), totalAyahs)
      for (const surah of surahs) {
        if (remaining <= surah.numberOfAyahs) return { surah: surah.number, ayah: remaining }
        remaining -= surah.numberOfAyahs
      }
      return { surah: 114, ayah: 6 }
    }
    const pageAt = (position: number) => {
      let page = 1
      for (const [key, reference] of Object.entries(meta.pages.references).sort(([a], [b]) => Number(a) - Number(b))) {
        const start = absolutePosition(reference)
        if (start !== null && start <= position) page = Number(key) + 1
        else break
      }
      return page
    }
    const makeRange = (number: number, start: AyahReference, nextStart: AyahReference | null) => {
      const absoluteStart = absolutePosition(start) ?? 1
      const absoluteEnd = nextStart ? (absolutePosition(nextStart) ?? totalAyahs + 1) - 1 : totalAyahs
      const end = referenceAt(absoluteEnd)
      const startPage = pageAt(absoluteStart)
      const endPage = pageAt(absoluteEnd)
      const startSurah = surahs.find(item => item.number === start.surah)
      const endSurah = surahs.find(item => item.number === end.surah)
      return {
        number,
        absoluteStart,
        absoluteEnd,
        start: { ...start, surahName: startSurah?.name ?? '', englishName: startSurah?.englishName ?? '' },
        end: { ...end, surahName: endSurah?.name ?? '', englishName: endSurah?.englishName ?? '' },
        startPage,
        endPage,
        pageCount: Math.max(1, endPage - startPage + 1),
      }
    }

    const juzStarts = Object.entries(meta.juzs.references).sort(([a], [b]) => Number(a) - Number(b)).map(([, reference]) => reference)
    const quarterStarts = Object.entries(meta.hizbQuarters.references).sort(([a], [b]) => Number(a) - Number(b)).map(([, reference]) => reference)
    const juzs = juzStarts.map((start, index) => makeRange(index + 1, start, juzStarts[index + 1] ?? null))
    const quarters = quarterStarts.map((start, index) => makeRange(index + 1, start, quarterStarts[index + 1] ?? null))
    const hizbs = Array.from({ length: 60 }, (_, index) => {
      const startIndex = index * 4
      return makeRange(index + 1, quarterStarts[startIndex], quarterStarts[startIndex + 4] ?? null)
    })

    return NextResponse.json({ juzs, hizbs, quarters, totalPages: 604, totalAyahs }, {
      headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
    })
  } catch {
    return NextResponse.json({ error: 'Unable to load Quran division metadata right now.' }, { status: 503 })
  }
}
