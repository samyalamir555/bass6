'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { BookOpen, Search } from 'lucide-react'
import { quranLocales, type QuranLocale } from '@/lib/quran/i18n'

const topics = [
  { title: 'الإيمان والتوحيد', refs: [[112, 1], [2, 285], [21, 25]] },
  { title: 'الأخلاق والآداب', refs: [[68, 4], [49, 11], [16, 90]] },
  { title: 'الصبر والتوبة', refs: [[2, 153], [39, 53], [3, 135]] },
  { title: 'الرحمة والتسامح', refs: [[7, 156], [24, 22], [41, 34]] },
  { title: 'الأسرة والعلاقات', refs: [[17, 23], [30, 21], [31, 14]] },
  { title: 'قصص الأنبياء', refs: [[12, 4], [21, 87], [28, 7]] },
  { title: 'الجنة والنار', refs: [[3, 133], [39, 73], [67, 6]] },
  { title: 'اليوم الآخر', refs: [[99, 1], [99, 7], [99, 8]] },
  { title: 'الرزق والعمل', refs: [[51, 58], [62, 10], [53, 39]] },
  { title: 'الدعاء والذكر', refs: [[2, 186], [13, 28], [40, 60]] },
]

const englishTopics = ['Faith and monotheism', 'Character and manners', 'Patience and repentance', 'Mercy and forgiveness', 'Family and relationships', 'Stories of the prophets', 'Paradise and Hell', 'The Last Day', 'Provision and work', 'Prayer and remembrance']

type Surah = { number: number; name: string; englishName: string; ayahs: { number: number; numberInSurah: number; text: string }[] }
const fetchSurahs = async (urls: string[]) => Promise.all(urls.map(async url => {
  const response = await fetch(url)
  if (!response.ok) throw new Error('تعذر تحميل الآيات')
  return response.json() as Promise<Surah>
}))

export default function QuranTopics({ onOpen, locale }: { onOpen: (surah: number, ayah: number) => void; locale: QuranLocale }) {
  const [active, setActive] = useState(0)
  const [query, setQuery] = useState('')
  const topic = topics[active]
  const edition = quranLocales.find(item => item.code === locale)?.translation
  const urls = [...new Set(topic.refs.map(([surah]) => `/api/quran/${surah}${locale === 'ar' ? '' : `?edition=${edition}`}`))]
  const { data, error, isLoading } = useSWR<Surah[]>(urls, fetchSurahs)
  return <section className="quran-learning-card quran-topic-explorer" aria-labelledby="quran-topics-heading">
    <div className="quran-section-heading is-compact"><span className="quran-heading-icon"><Search aria-hidden="true" /></span><div><h2 id="quran-topics-heading">{locale === 'ar' ? 'موضوعات القرآن' : 'Quran topics'}</h2><p>{locale === 'ar' ? 'استكشف آيات مختارة بحسب الموضوع، ثم افتح الآية لتقرأ تفسيرها.' : 'Explore selected verses by topic, then open a verse to read its commentary.'}</p></div></div>
    <label className="quran-search-field"><Search size={18} aria-hidden="true" /><span className="sr-only">{locale === 'ar' ? 'البحث عن موضوع' : 'Search topics'}</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder={locale === 'ar' ? 'ابحث عن موضوع' : 'Search topics'} /></label>
    <div className="quran-topic-grid" role="group" aria-label={locale === 'ar' ? 'الموضوعات' : 'Topics'}>{topics.map((item, index) => (locale === 'ar' ? item.title : englishTopics[index]).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()) && <button type="button" key={item.title} aria-pressed={active === index} onClick={() => setActive(index)}><span>{locale === 'ar' ? item.title : englishTopics[index]}</span><small>{item.refs.length} {locale === 'ar' ? 'آيات مختارة' : 'selected verses'}</small></button>)}</div>
    <div className="quran-topic-verses" aria-live="polite"><h3>{locale === 'ar' ? topic.title : englishTopics[active]}</h3>{isLoading && <p>{locale === 'ar' ? 'جارٍ تحميل الآيات…' : 'Loading verses…'}</p>}{error && <p role="alert">{locale === 'ar' ? 'تعذر تحميل الآيات، يرجى المحاولة لاحقًا.' : 'Unable to load verses. Please try again later.'}</p>}{topic.refs.map(([surahNumber, ayahNumber]) => {
      const surah = data?.find(item => item.number === surahNumber)
      const ayah = surah?.ayahs.find(item => item.numberInSurah === ayahNumber)
      if (!surah || !ayah) return null
      return <article key={`${surahNumber}:${ayahNumber}`} className="quran-reflection-entry"><p lang={locale} dir={quranLocales.find(item => item.code === locale)?.direction} className="quran-topic-verse">{ayah.text}</p><strong>{locale === 'ar' ? surah.name : surah.englishName} · {locale === 'ar' ? 'الآية' : 'Verse'} {ayahNumber}</strong><div className="quran-inline-actions"><button type="button" onClick={() => onOpen(surahNumber, ayahNumber)}><BookOpen size={15} aria-hidden="true" />{locale === 'ar' ? 'فتح الآية والتفسير' : 'Open verse and commentary'}</button></div></article>
    })}</div>
  </section>
}
