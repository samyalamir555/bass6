import { cookies } from 'next/headers'
import IslamicHome from '@/components/islamic-home'
import { isSiteLanguage } from '@/lib/language'
import { tasbeehPhrases } from '@/lib/tasbeeh'
import { isQuranLocale } from '@/lib/quran/i18n'
import { getPublicQuranAdminStatus } from '@/lib/quran/admin'

export default async function Page() {
  const [cookieStore, isAdmin] = await Promise.all([cookies(), getPublicQuranAdminStatus()])
  const initialTheme = cookieStore.get('basseera-theme')?.value === 'light' ? 'light' : 'dark'
  const quranLocaleCookie = cookieStore.get('basseera-quran-language')?.value
  const initialQuranLocale = isQuranLocale(quranLocaleCookie) ? quranLocaleCookie : 'ar'
  const initialSurah = 1
  const initialAyah = null
  const languageCookie = cookieStore.get('basseera-language')?.value
  const initialLanguage = isSiteLanguage(languageCookie) ? languageCookie : 'ar'
  const countValue = Number.parseInt(cookieStore.get('basseera-tasbeeh-count')?.value ?? '', 10)
  const targetValue = Number.parseInt(cookieStore.get('basseera-tasbeeh-target')?.value ?? '', 10)
  const phraseIndex = Number.parseInt(cookieStore.get('basseera-tasbeeh-phrase')?.value ?? '', 10)
  const initialCount = Number.isInteger(countValue) && countValue >= 0 && countValue <= 999 ? countValue : 0
  const initialTarget = Number.isInteger(targetValue) && targetValue > 0 && targetValue <= 999 ? targetValue : 33
  const initialDhikr = tasbeehPhrases[phraseIndex] ?? tasbeehPhrases[0]
  return <IslamicHome initialTheme={initialTheme} initialLanguage={initialLanguage} initialCount={initialCount} initialTarget={initialTarget} initialDhikr={initialDhikr} initialQuranLocale={initialQuranLocale} initialSurah={initialSurah} initialAyah={initialAyah} isAdmin={isAdmin} />
}
