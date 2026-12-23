'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import useSWR from 'swr'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, ArrowRight, ArrowUp, BookOpen, Check, ChevronDown, Copy, Download, Globe2, Headphones,
  Heart, Languages, LogIn, Maximize2, Moon, Play, Search, Settings2, Share2, Sparkles, Sun, X,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import QuranActivityChart from '@/components/quran/activity-chart'
import QuranKhatmaGroups from '@/components/quran/quran-khatma-groups'
import QuranStudyLibrary from '@/components/quran/quran-study-library'
import QuranTopics from '@/components/quran/quran-topics'
import QuranSciences from '@/components/quran/quran-sciences'
import { isQuranLocale, quranCopy, quranExtraCopy, quranLocales, type QuranLocale } from '@/lib/quran/i18n'
import { quranReciters, quranTafsirs } from '@/lib/quran/catalog'
import { useQuranPlayer, type QuranTrack } from '@/components/quran/quran-player'

type SurahInfo = {
  number: number
  name: string
  englishName: string
  englishNameTranslation: string
  numberOfAyahs: number
  revelationType: string
}

type Ayah = {
  number: number
  numberInSurah: number
  text: string
  juz?: number
  page?: number
  sajda?: boolean | { id: number }
  hizbQuarter?: number
  audio?: string
  surah?: SurahInfo
}

type SurahData = SurahInfo & { ayahs: Ayah[]; edition?: { identifier: string; name: string; englishName: string; language?: string } }
type PageData = { number: number; ayahs: (Ayah & { surah: SurahInfo })[] }
type DailyAyah = Ayah & { surah: SurahInfo; translation: string; translationSource: string }
type SearchResult = { number: number; numberInSurah: number; text: string; surah: SurahInfo }
type ReciterInfo = { identifier: string; name: string; englishName: string }
type QuranDivision = {
  number: number
  absoluteStart: number
  absoluteEnd: number
  start: { surah: number; ayah: number; surahName: string; englishName: string }
  end: { surah: number; ayah: number; surahName: string; englishName: string }
  startPage: number
  endPage: number
  pageCount: number
}
type QuranStructure = { juzs: QuranDivision[]; hizbs: QuranDivision[]; quarters: QuranDivision[]; totalPages: number; totalAyahs: number }
type QuranAccount = {
  bookmarks: { id: string; surahNumber: number; ayahNumber: number; note: string | null; collection: string; createdAt: string }[]
  reflections: { id: string; surahNumber: number; ayahNumber: number | null; title: string; body: string; createdAt: string; updatedAt: string }[]
  progress: { surahNumber: number; ayahNumber: number; updatedAt: string } | null
  memorization: { id: string; surahNumber: number; startAyah: number; endAyah: number; mastery: number; status: string; updatedAt: string }[]
  khatmas: { id: string; name: string; startDate: string; targetDate: string; currentPage: number; completedAt: string | null; createdAt: string }[]
  activity: { activityDate: string; pagesRead: number; ayahsRead: number; listeningSeconds: number }[]
  settings: { translationEdition: string; tafsirEdition: string; reciter: string; dailyPageGoal: number; fontScale: number; lineSpacing: number; fontFamily: string; reminderEnabled: boolean; reminderTime: string | null } | null
}

type QuranExperienceProps = {
  initialLocale: QuranLocale
  controlledLocale?: QuranLocale
  initialTheme: 'light' | 'dark'
  initialSurah: number
  initialAyah: number | null
  isAdmin: boolean
  embedded?: boolean
}

const quranCacheName = 'basseera-quran-public-v1'

const fetcher = async (url: string) => {
  const cacheable = url.startsWith('/api/quran/') && !url.startsWith('/api/quran/account')
  const cacheKey = typeof window === 'undefined' ? null : new Request(new URL(url, window.location.origin))
  try {
    const response = await fetch(url)
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}))
      throw new Error(payload.error || 'Unable to load Quran data.')
    }
    if (cacheable && cacheKey && 'caches' in window) {
      try {
        const cache = await window.caches.open(quranCacheName)
        await cache.put(cacheKey, response.clone())
      } catch {
        // The public network response remains usable when browser offline storage is unavailable.
      }
    }
    return await response.json()
  } catch (error) {
    if (cacheable && cacheKey && typeof window !== 'undefined' && 'caches' in window) {
      try {
        const cached = await window.caches.match(cacheKey)
        if (cached) return cached.json()
      } catch {
        // Keep the original network error if cache lookup is unavailable.
      }
    }
    throw error
  }
}

const localDateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const toLocalDateInput = (date: Date) => localDateKey(date)
const normalizeSearch = (value: string) => value.normalize('NFKD')
  .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي')
  .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
  .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
  .toLowerCase().trim()

export default function QuranExperience({ initialLocale, controlledLocale, initialTheme, initialSurah, initialAyah, isAdmin, embedded = false }: QuranExperienceProps) {
  const router = useRouter()
  const { data: sessionData } = useSession()
  const user = sessionData?.user
  const { playQueue, currentTrack } = useQuranPlayer()
  const [locale, setLocale] = useState<QuranLocale>(controlledLocale ?? initialLocale)
  const [theme, setTheme] = useState(initialTheme)
  const localeInfo = quranLocales.find(item => item.code === locale) ?? quranLocales[0]
  const copy = quranCopy[locale]
  const extraCopy = quranExtraCopy[locale]
  const direction = localeInfo.direction
  const signInUrl = embedded ? '/sign-in?next=%2F%23quran' : '/sign-in?next=%2Fquran'
  const PlatformRoot = embedded ? 'div' : 'main'
  const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale])
  const [surahNumber, setSurahNumber] = useState(initialSurah)
  const [pageMode, setPageMode] = useState(false)
  const [pageNumber, setPageNumber] = useState(1)
  const [pageInput, setPageInput] = useState('1')
  const translationEdition = localeInfo.translation
  const [tafsirEdition, setTafsirEdition] = useState('ar.muyassar')
  const [reciter, setReciter] = useState('ar.alafasy')
  const [fontScale, setFontScale] = useState(100)
  const [lineSpacing, setLineSpacing] = useState(200)
  const [fontFamily, setFontFamily] = useState<'amiri' | 'naskh'>('amiri')
  const [dailyPageGoal, setDailyPageGoal] = useState(20)
  const [reminderEnabled, setReminderEnabled] = useState(false)
  const [reminderTime, setReminderTime] = useState('20:00')
  const showTranslation = locale !== 'ar'
  const [focusMode, setFocusMode] = useState(false)
  const [activeSection, setActiveSection] = useState<string | null>(initialAyah ? 'reader' : null)
  const [searchText, setSearchText] = useState('')
  const scrollTarget = useRef<number | null>(null)
  const searchEdition = locale === 'ar' ? 'quran-uthmani' : localeInfo.translation
  const [selectedAyah, setSelectedAyah] = useState<Ayah | null>(null)
  const [tafsirOpen, setTafsirOpen] = useState(false)
  const [pendingAyah, setPendingAyah] = useState<{ surahNumber: number; ayahNumber: number } | null>(initialAyah ? { surahNumber: initialSurah, ayahNumber: initialAyah } : null)
  const [audioRequest, setAudioRequest] = useState<{ surahNumber: number; ayahNumber: number } | null>(null)
  const [memoryStart, setMemoryStart] = useState(1)
  const [memoryEnd, setMemoryEnd] = useState(1)
  const [khatmaDays, setKhatmaDays] = useState(30)
  const [khatmaName, setKhatmaName] = useState('ختمتي الجديدة')
  const [isCreatingKhatma, setIsCreatingKhatma] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef<number | null>(null)
  const progressTimer = useRef<number | null>(null)
  const settingsApplied = useRef(false)
  const reminderTimer = useRef<number | null>(null)
  const reminderNotifiedDate = useRef('')

  const { data: surahs } = useSWR<SurahInfo[]>('/api/quran/surahs', fetcher)
  const { data: catalogReciters } = useSWR<ReciterInfo[]>('/api/quran/reciters', fetcher)
  const { data: structure } = useSWR<QuranStructure>('/api/quran/structure', fetcher)
  const { data: dailyAyah } = useSWR<DailyAyah>(`/api/quran/daily?edition=${translationEdition}`, fetcher)
  const { data: surah, error: surahError } = useSWR<SurahData>(`/api/quran/${surahNumber}`, fetcher)
  const { data: translation, error: translationError } = useSWR<SurahData>(showTranslation ? `/api/quran/${surahNumber}?edition=${translationEdition}` : null, fetcher)
  const pageKey = pageMode ? `/api/quran/page/${pageNumber}` : null
  const translatedPageKey = pageMode && showTranslation ? `/api/quran/page/${pageNumber}?edition=${translationEdition}` : null
  const { data: readerPage, error: readerPageError } = useSWR<PageData>(pageKey, fetcher)
  const { data: translatedPage, error: translatedPageError } = useSWR<PageData>(translatedPageKey, fetcher)
  const audioKey = audioRequest ? `/api/quran/${audioRequest.surahNumber}?edition=${reciter}` : null
  const { data: audioSurah, error: audioError } = useSWR<SurahData>(audioKey, fetcher)
  const tafsirKey = selectedAyah && tafsirOpen ? `/api/tafsir/${selectedAyah.number}?edition=${tafsirEdition}` : null
  const { data: tafsir, isLoading: tafsirLoading } = useSWR<{ text: string; source: string; sourceUrl: string; isExcerpt?: boolean }>(tafsirKey, fetcher)
  const normalizedSearch = normalizeSearch(searchText)
  const matchingSurahs = normalizedSearch ? (surahs ?? []).filter(item => [item.name, item.englishName, item.englishNameTranslation].some(value => normalizeSearch(value).includes(normalizedSearch)) || String(item.number) === normalizedSearch).slice(0, 12) : []
  const searchKey = normalizedSearch.length >= 2 && !/^\d+$/.test(normalizedSearch) ? `/api/quran/search?q=${encodeURIComponent(searchText.trim())}&edition=${searchEdition}` : null
  const { data: searchResults, error: searchError } = useSWR<SearchResult[]>(searchKey, fetcher)
  const { data: account, error: accountError, mutate: mutateAccount } = useSWR<QuranAccount>(user ? '/api/quran/account' : null, fetcher)
  const { data: favoritesData, mutate: mutateFavorites } = useSWR<{ items: { itemType: string; itemKey: string }[] }>(user ? '/api/favorites' : null, fetcher)
  const favoriteSurahs = favoritesData?.items.filter(item => item.itemType === 'surah') ?? []
  const availableReciters = catalogReciters?.length ? catalogReciters : quranReciters
  const isCurrentSurahFavorite = favoriteSurahs.some(item => item.itemKey === String(surahNumber))

  const notify = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2800)
  }, [])

  const saveReadingPosition = (targetSurah: number, targetAyah: number) => {
    document.cookie = `basseera-quran-position=${targetSurah}:${targetAyah}; Path=/; Max-Age=31536000; SameSite=Lax`
    if (!user) return
    if (progressTimer.current) window.clearTimeout(progressTimer.current)
    progressTimer.current = window.setTimeout(() => {
      void fetch('/api/quran/account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'progress', surahNumber: targetSurah, ayahNumber: targetAyah }),
      }).then(response => {
        if (response.ok) void mutateAccount()
      }).catch(() => undefined)
    }, 500)
  }

  const selectAyah = (ayah: Ayah, targetSurah = ayah.surah?.number ?? surahNumber) => {
    setSelectedAyah(ayah)
    setTafsirOpen(false)
    setSurahNumber(targetSurah)
    if (ayah.page) setPageNumber(ayah.page)
    saveReadingPosition(targetSurah, ayah.numberInSurah)
  }

  useEffect(() => {
    if (!embedded) {
      document.documentElement.lang = locale
      document.documentElement.dir = direction
    }
    document.cookie = `basseera-quran-language=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`
  }, [embedded, locale, direction])

  useEffect(() => {
    if (controlledLocale) setLocale(controlledLocale)
  }, [controlledLocale])

  useEffect(() => {
    if (!account?.settings || settingsApplied.current) return
    const saved = account.settings
    setTafsirEdition(saved.tafsirEdition)
    setReciter(saved.reciter)
    setDailyPageGoal(saved.dailyPageGoal)
    setFontScale(saved.fontScale)
    setLineSpacing(saved.lineSpacing)
    setFontFamily(saved.fontFamily === 'naskh' ? 'naskh' : 'amiri')
    setReminderEnabled(saved.reminderEnabled ?? false)
    setReminderTime(saved.reminderTime ?? '20:00')
    settingsApplied.current = true
  }, [account?.settings])

  const userId = user?.id
  useEffect(() => {
    if (!reminderEnabled || !userId) return
    const checkReminder = () => {
      const now = new Date()
      const currentMinutes = now.getHours() * 60 + now.getMinutes()
      const [hours, minutes] = reminderTime.split(':').map(Number)
      const today = localDateKey(now)
      if (currentMinutes < hours * 60 + minutes || reminderNotifiedDate.current === today) return
      const message = locale === 'ar' ? 'حان موعد وردك اليومي من القرآن الكريم.' : 'It is time for your daily Quran reading.'
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(locale === 'ar' ? 'موعد وردك اليومي' : 'Daily Quran reminder', { body: message })
      } else {
        notify(message)
      }
      reminderNotifiedDate.current = today
    }
    checkReminder()
    reminderTimer.current = window.setInterval(checkReminder, 60_000)
    return () => {
      if (reminderTimer.current !== null) window.clearInterval(reminderTimer.current)
      reminderTimer.current = null
    }
  }, [reminderEnabled, reminderTime, userId, locale, notify])

  useEffect(() => {
    if (!pendingAyah || surah?.number !== pendingAyah.surahNumber) return
    const ayah = surah.ayahs.find(item => item.numberInSurah === pendingAyah.ayahNumber)
    if (ayah) {
      scrollTarget.current = ayah.number
      selectAyah(ayah, pendingAyah.surahNumber)
      setTafsirOpen(true)
    }
    setPendingAyah(null)
  }, [pendingAyah, surah])

  useEffect(() => {
    if (!selectedAyah || scrollTarget.current !== selectedAyah.number) return
    document.getElementById(`quran-ayah-${selectedAyah.number}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    scrollTarget.current = null
  }, [selectedAyah])

  useEffect(() => {
    setPageInput(String(pageNumber))
  }, [pageNumber])

  useEffect(() => {
    if (!pageMode || !readerPage?.ayahs[0]) return
    const firstAyah = readerPage.ayahs[0]
    setPageNumber(readerPage.number)
    if (firstAyah.surah.number !== surahNumber) setSurahNumber(firstAyah.surah.number)
    saveReadingPosition(firstAyah.surah.number, firstAyah.numberInSurah)
  }, [pageMode, readerPage])

  useEffect(() => {
    if (!audioRequest || audioSurah?.number !== audioRequest.surahNumber) return
    const tracks: QuranTrack[] = audioSurah.ayahs.flatMap(ayah => typeof ayah.audio === 'string' ? [{
      url: ayah.audio,
      surahNumber: audioSurah.number,
      surahName: audioSurah.name,
      ayahNumber: ayah.numberInSurah,
      reciterName: availableReciters.find(item => item.identifier === reciter)?.name ?? reciter,
    }] : [])
    const startingIndex = tracks.findIndex(track => track.ayahNumber === audioRequest.ayahNumber)
    if (tracks.length) playQueue(tracks, Math.max(startingIndex, 0))
    else notify('Audio is unavailable for this reciter and surah.')
    setAudioRequest(null)
  }, [audioRequest, audioSurah, availableReciters, notify, playQueue, reciter])

  useEffect(() => {
    if (!audioRequest || !audioError) return
    notify('تعذر تحميل تلاوة هذا القارئ الآن. جرّب مرة أخرى أو اختر قارئًا آخر.')
    setAudioRequest(null)
  }, [audioRequest, audioError, notify])

  const readerAyahs = pageMode ? readerPage?.ayahs ?? [] : surah?.ayahs ?? []
  const readerTranslationAyahs = pageMode ? translatedPage?.ayahs : translation?.ayahs
  const todayKey = localDateKey(new Date())
  const currentPosition = account?.progress
    ? (surahs?.filter(item => item.number < account.progress!.surahNumber).reduce((total, item) => total + item.numberOfAyahs, 0) ?? 0) + account.progress.ayahNumber
    : 0
  const todayActivity = account?.activity.find(item => item.activityDate === todayKey)
  const pagesToday = todayActivity?.pagesRead ?? 0
  const monthlyActivity = account?.activity.filter(item => item.activityDate.startsWith(todayKey.slice(0, 7))) ?? []
  const pagesThisMonth = monthlyActivity.reduce((sum, item) => sum + item.pagesRead, 0)
  const listeningThisMonth = monthlyActivity.reduce((sum, item) => sum + item.listeningSeconds, 0)
  const currentJuz = structure?.juzs.find(item => currentPosition >= item.absoluteStart && currentPosition <= item.absoluteEnd)?.number ?? 0
  const activeKhatma = account?.khatmas.find(item => !item.completedAt) ?? null
  const journeyPages = account?.activity.reduce((sum, item) => sum + item.pagesRead, 0) ?? 0
  const journeyAyahs = account?.activity.reduce((sum, item) => sum + item.ayahsRead, 0) ?? 0
  const memorizedCount = account?.memorization.filter(item => item.status === 'memorized').length ?? 0
  const weekData = useMemo(() => {
    const entries = account?.activity ?? []
    const now = new Date()
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index))
      const key = localDateKey(day)
      return {
        day: new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(day),
        pages: entries.find(item => item.activityDate === key)?.pagesRead ?? 0,
      }
    })
  }, [account?.activity, locale])

  const persist = async (body: Record<string, unknown>, method: 'POST' | 'DELETE' = 'POST') => {
    if (!user) {
      notify(copy.signIn)
      router.push(signInUrl)
      return false
    }
    try {
      const response = await fetch('/api/quran/account', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'Unable to save this update.')
      await mutateAccount()
      return true
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to save this update.')
      return false
    }
  }

  const openSurah = (number: number) => {
    setActiveSection('reader')
    setSurahNumber(number)
    setPageMode(false)
    setSelectedAyah(null)
    setPendingAyah(null)
    document.getElementById('quran-reader')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const openPage = (number: number) => {
    const nextPage = Math.min(604, Math.max(1, Math.round(number)))
    setPageNumber(nextPage)
    setPageMode(true)
    setSelectedAyah(null)
    setPendingAyah(null)
    document.getElementById('quran-reader')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const openReference = (number: number, ayahNumber: number) => {
    setActiveSection('reader')
    setSurahNumber(number)
    setPageMode(false)
    setPendingAyah({ surahNumber: number, ayahNumber })
    setSelectedAyah(null)
    saveReadingPosition(number, ayahNumber)
  }

  const handleLocaleChange = (nextValue: string) => {
    if (!isQuranLocale(nextValue)) return
    setLocale(nextValue)
  }

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
    document.cookie = `basseera-theme=${next}; Path=/; Max-Age=31536000; SameSite=Lax`
  }

  const copyAyah = async (ayah: Ayah, surahName: string, withoutDiacritics = false) => {
    try {
  const translatedText = dailyAyah?.number === ayah.number ? dailyAyah.translation : readerTranslationAyahs?.find(item => item.number === ayah.number)?.text
  if (showTranslation && !translatedText) return notify(copy.noResults)
  const verseText = showTranslation ? translatedText! : ayah.text
  const text = withoutDiacritics ? verseText.replace(/[\u064B-\u065F\u0670\u0640]/g, '') : verseText
  await navigator.clipboard.writeText(`${text} — ${surahName} ${ayah.numberInSurah}`)
      notify(copy.copy)
    } catch {
      notify('Clipboard access is unavailable in this browser.')
    }
  }

  const shareAyah = async (ayah: Ayah, surahName: string) => {
  const translatedText = dailyAyah?.number === ayah.number ? dailyAyah.translation : readerTranslationAyahs?.find(item => item.number === ayah.number)?.text
  if (showTranslation && !translatedText) return notify(copy.noResults)
  const text = `${showTranslation ? translatedText : ayah.text} — ${surahName} ${ayah.numberInSurah}`
  try {
      if (navigator.share) await navigator.share({ title: copy.title, text })
      else await navigator.clipboard.writeText(text)
      notify(copy.share)
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      notify('Unable to share this ayah right now.')
    }
  }

  const toggleSurahFavorite = async () => {
    if (!user) {
      notify(copy.signIn)
      router.push(signInUrl)
      return
    }
    const method = isCurrentSurahFavorite ? 'DELETE' : 'POST'
    try {
      const response = await fetch('/api/favorites', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ itemType: 'surah', itemKey: String(surahNumber) }) })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'Unable to update favorites.')
      await mutateFavorites()
      notify(method === 'DELETE' ? copy.removeBookmark : copy.bookmark)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to update favorites.')
    }
  }

  const markRead = async (ayah: Ayah, targetSurah = ayah.surah?.number ?? surahNumber) => {
    const saved = await persist({
      type: 'read',
      surahNumber: targetSurah,
      ayahNumber: ayah.numberInSurah,
      pageNumber: ayah.page,
      activityDate: todayKey,
      khatmaId: activeKhatma?.id,
    })
    if (saved) notify(copy.markRead)
  }

  const addMemorization = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const saved = await persist({ type: 'memorization', surahNumber, startAyah: memoryStart, endAyah: memoryEnd, mastery: 0, status: 'learning' })
    if (saved) notify(copy.memorization)
  }

  const updateMemorization = (item: QuranAccount['memorization'][number]) => {
    const mastery = Math.min(100, item.mastery + 25)
    const status = mastery === 100 ? 'memorized' : mastery >= 50 ? 'review' : 'learning'
    void persist({ type: 'memorization', surahNumber: item.surahNumber, startAyah: item.startAyah, endAyah: item.endAyah, mastery, status })
  }

  const createKhatma = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const start = new Date()
    const due = new Date(start)
    due.setDate(due.getDate() + khatmaDays)
    const saved = await persist({
      type: 'khatma',
      name: khatmaName.trim() || copy.khatma,
      startDate: toLocalDateInput(start),
      targetDate: toLocalDateInput(due),
    })
    if (saved) {
      setIsCreatingKhatma(false)
      notify(copy.khatma)
    }
  }

  const downloadForOffline = async () => {
    if (!('caches' in window)) return notify('ميزة القراءة دون اتصال غير متاحة في هذا المتصفح.')
    const urls = pageMode
      ? [`/api/quran/page/${pageNumber}`, ...(showTranslation ? [`/api/quran/page/${pageNumber}?edition=${translationEdition}`] : [])]
      : [`/api/quran/${surahNumber}`, ...(showTranslation ? [`/api/quran/${surahNumber}?edition=${translationEdition}`] : [])]
    try {
      const cache = await window.caches.open(quranCacheName)
      await Promise.all(urls.map(async url => {
        const response = await fetch(url)
        if (!response.ok) throw new Error('تعذر تنزيل بيانات الصفحة.')
        await cache.put(new Request(new URL(url, window.location.origin)), response.clone())
      }))
      notify('أصبحت القراءة المحددة متاحة دون اتصال.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'تعذر تجهيز القراءة دون اتصال.')
    }
  }

  const toggleFullscreen = async () => {
    const reader = document.getElementById('quran-reader')
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (reader?.requestFullscreen) await reader.requestFullscreen()
  }

  const saveSettings = async () => {
    if (reminderEnabled && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => 'denied' as NotificationPermission)
    }
    const saved = await persist({ type: 'settings', translationEdition, tafsirEdition, reciter, dailyPageGoal, fontScale, lineSpacing, fontFamily, reminderEnabled, reminderTime })
    if (saved) notify(copy.save)
  }

  const requestAudio = (ayahNumber = 1, targetSurah = surahNumber) => setAudioRequest({ surahNumber: targetSurah, ayahNumber })
  const dailySurahName = (locale === 'ar' ? dailyAyah?.surah.name : dailyAyah?.surah.englishName) ?? ''
  const todayProgress = Math.min(100, Math.round((pagesToday / Math.max(dailyPageGoal, 1)) * 100))
  const activeKhatmaProgress = activeKhatma ? Math.min(100, Math.round((activeKhatma.currentPage / 604) * 100)) : 0
  const currentSurah = selectedAyah?.surah ?? (pageMode ? readerPage?.ayahs[0]?.surah : surah)
  const currentSurahName = (locale === 'ar' ? currentSurah?.name : currentSurah?.englishName) ?? `Surah ${surahNumber}`
  const localeFormatter = (value: number) => numberFormat.format(value)

  return (
    <PlatformRoot className={`quran-platform${focusMode ? ' is-focus-mode' : ''}`} dir={direction} lang={locale}>
      <header className={`quran-topbar${embedded ? ' quran-topbar-embedded' : ''}`}>
        {!embedded && <a className="quran-brand" href="/" aria-label="Basseera home"><span className="quran-brand-mark">ب</span><span>بصيرة</span></a>}
        {!embedded && <nav className="quran-nav" aria-label="Quran sections">
          <a href="#quran-sections">{locale === 'ar' ? 'أقسام القرآن' : 'Quran sections'}</a>
        </nav>}
        <div className="quran-top-actions">
          {!embedded && <label className="quran-language-select" aria-label="Choose interface language">
            <Globe2 size={17} />
            <select value={locale} onChange={event => handleLocaleChange(event.target.value)}>
              {quranLocales.map(item => <option value={item.code} key={item.code}>{item.name}</option>)}
            </select>
          </label>}
          {!embedded && <button className="quran-icon-button" type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>}
          {isAdmin && <a className="quran-login-link" href="/admin/quran" aria-label="إدارة محتوى القرآن"><Settings2 size={14} /><span>الإدارة</span></a>}
          {!user && <a className="quran-login-link" href={signInUrl} aria-label={copy.signIn}><LogIn size={14} /><span>{copy.signIn}</span></a>}
        </div>
      </header>

      <section className="quran-hero" aria-labelledby="quran-title">
        <div className="quran-hero-copy">
          <span className="quran-eyebrow"><Sparkles size={15} /> {copy.title}</span>
          <h1 id="quran-title">{copy.title}</h1>
          <p>{copy.subtitle}</p>
          <div className="quran-hero-actions">
            <button className="quran-primary-button" type="button" onClick={() => account?.progress ? openReference(account.progress.surahNumber, account.progress.ayahNumber) : openSurah(surahNumber)}><BookOpen size={17} />{account?.progress ? copy.continue : copy.start}</button>
            <button className="quran-secondary-button" type="button" onClick={() => requestAudio()}><Headphones size={17} />{copy.listen}</button>
          </div>
        </div>
        <div className="quran-hero-stats" aria-label="Quran facts">
          <StatItem value={114} label={copy.index} locale={locale} />
          <StatItem value={6236} label={copy.verses} locale={locale} />
          <StatItem value={30} label={copy.parts} locale={locale} />
          <StatItem value={60} label="أحزاب · Hizb" locale={locale} />
        </div>
        <div className="quran-ornament" aria-hidden="true">۞</div>
      </section>

      <div className="quran-page-content">
        <section id="quran-sections" aria-labelledby="quran-sections-heading" className="quran-section-picker">
          <div className="quran-section-heading"><span className="quran-heading-icon"><BookOpen size={20} /></span><div><h2 id="quran-sections-heading">{locale === 'ar' ? 'أقسام القرآن الكريم' : 'Explore the Quran'}</h2><p>{locale === 'ar' ? 'اختر القسم الذي ترغب في استكشافه' : 'Choose a section to explore'}</p></div></div>
          <div className="quran-section-choices">
            {[
              { id: 'reader', title: 'المصحف الإلكتروني', description: 'قراءة القرآن، السور، الآيات، الأجزاء، التفسير والاستماع.', en: 'Quran reader', enDescription: 'Read, listen and explore commentary.' },
              { id: 'memory', title: 'الحفظ والمراجعة', description: 'خطة حفظ، متابعة التقدم، ومراجعة الآيات.', en: 'Memorization and review', enDescription: 'Plan and track your memorization.' },
              { id: 'group', title: 'الختمة الجماعية', description: 'إنشاء ختمة، مشاركة كود، وتوزيع الأجزاء على المشاركين.', en: 'Group khatma', enDescription: 'Read together and share a group code.' },
              { id: 'topics', title: 'موضوعات القرآن', description: 'آيات مرتبة حسب الموضوعات مع التفسير والانتقال للمصحف.', en: 'Quran topics', enDescription: 'Explore verses by topic.' },
              { id: 'sciences', title: 'علوم القرآن', description: 'أسباب النزول، المكي والمدني، جمع القرآن، والقراءات.', en: 'Quran sciences', enDescription: 'Explore revelation, compilation and recitations.' },
              { id: 'tajweed', title: 'تعلم التجويد', description: 'دروس مرتبة من المبتدئ إلى المتقدم مع أمثلة وتدريبات.', en: 'Learn tajweed', enDescription: 'Lessons, examples and exercises.' },
              { id: 'virtues', title: 'فضائل القرآن', description: 'أحاديث صحيحة عن فضل القرآن وتلاوته وحفظه.', en: 'Virtues of the Quran', enDescription: 'Hadith on reading and learning the Quran.' },
            ].map(item => <button key={item.id} type="button" aria-expanded={activeSection === item.id} aria-controls="quran-selected-section" onClick={() => setActiveSection(activeSection === item.id ? null : item.id)}><span><strong>{locale === 'ar' ? item.title : item.en}</strong><small>{locale === 'ar' ? item.description : item.enDescription}</small></span><ChevronDown size={18} aria-hidden="true" /></button>)}
          </div>
        </section>
        <div id="quran-selected-section" className="quran-selected-section">
        {activeSection === 'reader' && <>
        <section className="quran-reader-section" id="quran-reader" aria-labelledby="quran-reader-title">
          <SectionHeading id="quran-reader-title" icon={<Languages size={20} />} title={copy.reader} description={copy.subtitle} />
          <div className="quran-reader-toolbar">
            <label><span>{copy.index}</span><select value={surahNumber} onChange={event => openSurah(Number(event.target.value))}>{surahs?.map(item => <option value={item.number} key={item.number}>{item.number}. {locale === 'ar' ? `${item.name} — ${item.englishName}` : item.englishName}</option>) ?? <option value={surahNumber}>{currentSurahName}</option>}</select></label>
            <label><span>{copy.reciter}</span><select value={reciter} onChange={event => setReciter(event.target.value)}>{availableReciters.map(item => <option value={item.identifier} key={item.identifier}>{locale === 'ar' ? item.name : item.englishName}</option>)}</select></label>
            <label><span>{locale === 'ar' ? 'الجزء' : 'Juz'}</span><select value="" onChange={event => { const item = structure?.juzs.find(entry => entry.number === Number(event.target.value)); if (item) openReference(item.start.surah, item.start.ayah) }}><option value="">{locale === 'ar' ? 'اختر الجزء' : 'Select juz'}</option>{structure?.juzs.map(item => <option value={item.number} key={item.number}>{locale === 'ar' ? 'الجزء' : 'Juz'} {localeFormatter(item.number)}</option>)}</select></label>
            <label><span>{locale === 'ar' ? 'الآية' : 'Verse'}</span><select value="" onChange={event => { const ayah = Number(event.target.value); if (ayah) openReference(surahNumber, ayah) }}><option value="">{locale === 'ar' ? 'اختر الآية' : 'Select verse'}</option>{surah?.ayahs.map(item => <option value={item.numberInSurah} key={item.number}>{localeFormatter(item.numberInSurah)}</option>)}</select></label>
            <button className="quran-play-surah" type="button" onClick={() => requestAudio()} disabled={Boolean(audioRequest)}><Play size={15} />{audioRequest ? copy.loading : copy.play}</button>
            <label className="quran-search-field"><Search size={18} aria-hidden="true" /><span className="sr-only">{locale === 'ar' ? 'البحث في السور والآيات' : 'Search surahs and verses'}</span><input value={searchText} onChange={event => setSearchText(event.target.value)} placeholder={locale === 'ar' ? 'ابحث عن سورة أو كلمات من آية' : 'Search for a surah or words from a verse'} /></label>
          </div>
          {normalizedSearch && <div className="quran-search-results" aria-live="polite">
            {matchingSurahs.map(item => <button type="button" key={`surah-${item.number}`} onClick={() => { openSurah(item.number); setSearchText('') }}><span className="quran-result-ref">{locale === 'ar' ? 'سورة' : 'Surah'} {localeFormatter(item.number)}</span><span>{locale === 'ar' ? `${item.name} · ${item.englishName}` : item.englishName}</span></button>)}
            {searchError && <p className="quran-error-message">{locale === 'ar' ? 'تعذر البحث في الآيات الآن.' : 'Unable to search verses right now.'}</p>}
            {searchResults?.map(result => <button type="button" key={result.number} onClick={() => { openReference(result.surah.number, result.numberInSurah); setSearchText('') }}><span className="quran-result-ref">{locale === 'ar' ? result.surah.name : result.surah.englishName} · {localeFormatter(result.numberInSurah)}</span><span>{result.text}</span></button>)}
            {!matchingSurahs.length && (!searchKey || searchResults?.length === 0) && <p className="quran-empty-state">{copy.noResults}</p>}
          </div>}

          <div className="quran-page-controls" aria-label={locale === 'ar' ? 'التنقل بين صفحات المصحف' : 'Quran page navigation'}>
            <button type="button" aria-label={locale === 'ar' ? 'الصفحة السابقة' : 'Previous page'} disabled={!pageMode || pageNumber <= 1} onClick={() => openPage(pageNumber - 1)}><ArrowRight aria-hidden="true" />{locale === 'ar' ? 'السابق' : 'Previous'}</button>
            <button type="button" aria-label={locale === 'ar' ? 'الصفحة التالية' : 'Next page'} disabled={!pageMode || pageNumber >= 604} onClick={() => openPage(pageNumber + 1)}>{locale === 'ar' ? 'التالي' : 'Next'}<ArrowLeft aria-hidden="true" /></button>
            <label><span>{locale === 'ar' ? 'رقم الصفحة' : 'Page number'}</span><input type="number" min="1" max="604" value={pageInput} onChange={event => setPageInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229 && Number.isInteger(Number(pageInput)) && Number(pageInput) >= 1 && Number(pageInput) <= 604) openPage(Number(pageInput)) }} /></label>
            <button type="button" disabled={!pageInput || !Number.isInteger(Number(pageInput)) || Number(pageInput) < 1 || Number(pageInput) > 604} onClick={() => openPage(Number(pageInput))}>{locale === 'ar' ? 'انتقال' : 'Go'}</button>
            <button type="button" className={pageMode ? 'is-on' : ''} aria-pressed={pageMode} onClick={() => pageMode ? setPageMode(false) : openPage(selectedAyah?.page ?? surah?.ayahs[0]?.page ?? 1)}>{pageMode ? (locale === 'ar' ? 'عرض السورة' : 'Surah view') : (locale === 'ar' ? 'عرض صفحة المصحف' : 'Page view')}</button>
            <button type="button" className="quran-toggle-button" aria-pressed={focusMode} onClick={() => setFocusMode(value => !value)}>{focusMode ? (locale === 'ar' ? 'إنهاء التركيز' : 'Exit focus') : (locale === 'ar' ? 'وضع التركيز' : 'Focus mode')}</button>
            <button type="button" className="quran-toggle-button" onClick={() => void toggleFullscreen()}><Maximize2 aria-hidden="true" />{locale === 'ar' ? 'ملء الشاشة' : 'Full screen'}</button>
            <button type="button" className="quran-toggle-button" onClick={() => void downloadForOffline()}><Download aria-hidden="true" />{locale === 'ar' ? 'دون اتصال' : 'Offline reading'}</button>
          </div>

          <div className="quran-surah-heading">
            <div><span className="quran-small-label">{pageMode ? `${locale === 'ar' ? 'الصفحة' : 'Page'} ${localeFormatter(pageNumber)} · ` : ''}{(pageMode ? readerPage?.ayahs[0]?.surah.revelationType : surah?.revelationType) === 'Meccan' ? (locale === 'ar' ? 'مكية' : 'Meccan') : (locale === 'ar' ? 'مدنية' : 'Medinan')} · {pageMode ? readerPage?.ayahs.length ?? '—' : surah?.numberOfAyahs ?? '—'} {copy.verses}</span><h3>{currentSurahName}</h3><span className="quran-surah-english">{pageMode ? readerPage?.ayahs[0]?.surah.englishName : surah?.englishName} · {pageMode ? readerPage?.ayahs[0]?.surah.englishNameTranslation : surah?.englishNameTranslation}</span></div>
            <div className="quran-surah-heading-actions"><button className={`quran-text-button ${isCurrentSurahFavorite ? 'is-favorite' : ''}`} type="button" aria-pressed={isCurrentSurahFavorite} onClick={() => void toggleSurahFavorite()}><Heart size={16} fill={isCurrentSurahFavorite ? 'currentColor' : 'none'} />{isCurrentSurahFavorite ? (locale === 'ar' ? 'إزالة السورة من المفضلة' : 'Remove from favorites') : (locale === 'ar' ? 'إضافة السورة للمفضلة' : 'Add to favorites')}</button><button className="quran-text-button" type="button" onClick={() => setSettingsOpen(value => !value)}><Settings2 size={16} />{copy.settings}</button></div>
          </div>

          {settingsOpen && <div className="quran-settings-panel">
            <label><span>{copy.goal}</span><input type="number" min="1" max="604" value={dailyPageGoal} onChange={event => setDailyPageGoal(Math.min(604, Math.max(1, Number(event.target.value) || 1)))} /></label>
            <label><span>{copy.reader} · {extraCopy.fontSize}</span><input type="range" min="75" max="200" step="5" value={fontScale} onChange={event => setFontScale(Number(event.target.value))} /></label>
            <label><span>{locale === 'ar' ? 'المسافة بين السطور' : 'Line spacing'}</span><input type="range" min="150" max="260" step="5" value={lineSpacing} onChange={event => setLineSpacing(Number(event.target.value))} /></label>
            <label><span>{locale === 'ar' ? 'نوع الخط' : 'Font'}</span><select value={fontFamily} onChange={event => setFontFamily(event.target.value as 'amiri' | 'naskh')}><option value="amiri">{locale === 'ar' ? 'أميري' : 'Amiri'}</option><option value="naskh">{locale === 'ar' ? 'خط بصيرة' : 'Basseera'}</option></select></label>
            <label><span>{copy.tafsir}</span><select value={tafsirEdition} onChange={event => setTafsirEdition(event.target.value)}>{quranTafsirs.map(item => <option key={item.identifier} value={item.identifier}>{item.name} · {item.source}</option>)}</select></label>
            <div className="quran-reminder-control">
              <label className="quran-reminder-toggle"><input type="checkbox" checked={reminderEnabled} onChange={event => setReminderEnabled(event.target.checked)} /><span>تذكير يومي اختياري بموعد الورد</span></label>
              <label className="quran-reminder-time"><span>وقت التذكير حسب توقيت جهازك</span><input type="time" value={reminderTime} disabled={!reminderEnabled} onChange={event => setReminderTime(event.target.value)} /></label>
              <span className="quran-reminder-note">تصل الإشعارات أثناء بقاء بصيرة مفتوحة، وبعد السماح بإشعارات المتصفح.</span>
            </div>
            <button className="quran-primary-button" type="button" onClick={() => void saveSettings()}>{copy.save}</button>
          </div>}

          {pageMode && readerPageError ? <p className="quran-error-message" role="alert">{copy.noResults}</p> : pageMode && !readerPage ? <div className="quran-loading-panel">{copy.loading}</div> : !pageMode && surahError ? <p className="quran-error-message" role="alert">{copy.noResults}</p> : !pageMode && !surah ? <div className="quran-loading-panel">{copy.loading}</div> : <div className={`quran-mushaf-sheet${pageMode ? ' is-page' : ''}`}>
            {pageMode && <div className="quran-mushaf-page-number">۞ {localeFormatter(pageNumber)} ۞</div>}
            <div className={`quran-mushaf-text${showTranslation ? ' is-translated' : ''}`} lang={locale} dir={localeInfo.direction} style={{ fontSize: `${Math.min(48, Math.max(20, 29 * fontScale / 100))}px`, lineHeight: lineSpacing / 100, fontFamily: showTranslation ? 'sans-serif' : fontFamily === 'amiri' ? "'Amiri', serif" : "'Noto Sans Arabic', sans-serif" }}>
              {readerAyahs.map((ayah, index) => {
                const ayahSurahNumber = ayah.surah?.number ?? surahNumber
                const ayahSurahName = (locale === 'ar' ? ayah.surah?.name : ayah.surah?.englishName) ?? currentSurahName
                const translationAyah = readerTranslationAyahs?.[index]
                const isPlaying = currentTrack?.surahNumber === ayahSurahNumber && currentTrack.ayahNumber === ayah.numberInSurah
                const isSelected = selectedAyah?.number === ayah.number
                const previousAyah = readerAyahs[index - 1]
                return (
                  <span id={`quran-ayah-${ayah.number}`} className={`quran-verse-unit${isSelected ? ' is-selected' : ''}${isPlaying ? ' is-playing' : ''}`} key={ayah.number}>
                    {pageMode && index > 0 && ayah.surah && previousAyah?.surah?.number !== ayah.surah.number && <span className="quran-page-surah-break">{showTranslation ? ayah.surah.englishName : `سورة ${ayah.surah.name}`}</span>}
                    <span className="quran-mushaf-verse" role="button" tabIndex={0} onClick={() => selectAyah(ayah, ayahSurahNumber)} onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        selectAyah(ayah, ayahSurahNumber)
                      }
                    }} aria-pressed={isSelected} aria-label={`${showTranslation ? translationAyah?.text ?? copy.loading : ayah.text} · ${copy.verses} ${localeFormatter(ayah.numberInSurah)}`} title={copy.tafsir}>
                      {showTranslation ? <span className="quran-translation-text">{translationAyah?.text ?? (readerTranslationAyahs || (pageMode ? translatedPageError : translationError) ? copy.noResults : copy.loading)}</span> : <span className="quran-arabic-text">{ayah.text}</span>}
                      <span className="quran-ornamental-ayah" aria-hidden="true">۞ {localeFormatter(ayah.numberInSurah)}</span>
                    </span>
                    {isSelected && <span className="quran-ayah-actions">
                      <button type="button" onClick={() => setTafsirOpen(true)}><BookOpen size={18} />{copy.tafsir}</button>
                      <button type="button" onClick={() => requestAudio(ayah.numberInSurah, ayahSurahNumber)}><Play size={14} />{copy.listen}</button>
                      <button type="button" onClick={() => void copyAyah(ayah, ayahSurahName)}><Copy size={14} />{copy.copy}</button>
                      {locale === 'ar' && <button type="button" onClick={() => void copyAyah(ayah, ayahSurahName, true)}><Copy size={14} />نسخ دون تشكيل</button>}
                      <button type="button" onClick={() => void shareAyah(ayah, ayahSurahName)}><Share2 size={14} />{copy.share}</button>
                      <button type="button" onClick={() => void markRead(ayah, ayahSurahNumber)}><Check size={14} />{copy.markRead}</button>
                    </span>}
                  </span>
                )
              })}
            </div>
          </div>}

          {selectedAyah && tafsirOpen && <aside className="quran-tafsir-panel" aria-live="polite">
            <div className="quran-tafsir-heading"><div><span className="quran-small-label">{tafsir?.source ?? quranTafsirs.find(item => item.identifier === tafsirEdition)?.name}</span><h3>{selectedAyah.surah?.name ?? currentSurahName} · {copy.verses} {localeFormatter(selectedAyah.numberInSurah)}</h3></div><button className="quran-icon-button" type="button" onClick={() => setTafsirOpen(false)} aria-label="إغلاق التفسير"><X size={17} /></button></div>
            <p className="quran-tafsir-ayah" lang="ar" dir="rtl">{selectedAyah.text}</p>
            <p className="quran-tafsir-text">{tafsirLoading ? copy.loading : tafsir?.text ?? copy.noResults}</p>
            {tafsir?.isExcerpt && <p className="quran-source-note">عرض مقتطف من النص؛ تابع التفسير كاملاً في المصدر.</p>}
            <div className="quran-tafsir-actions"><button type="button" onClick={() => void copyAyah(selectedAyah, selectedAyah.surah?.name ?? currentSurahName)}><Copy size={18} />{copy.copy}</button></div>
          </aside>}
        </section>


        <section className="quran-daily-grid" aria-label={copy.daily}>
          <article className="quran-daily-card">
            <div className="quran-section-kicker"><span className="quran-kicker-icon"><Sparkles size={15} /></span>{copy.daily}</div>
            {dailyAyah ? <>
              {showTranslation ? <p className="quran-daily-translation" lang={locale} dir={localeInfo.direction}>{dailyAyah.translation}</p> : <p className="quran-daily-arabic" lang="ar" dir="rtl">{dailyAyah.text}</p>}
              <div className="quran-daily-footer">
                <span>{dailySurahName} · {localeFormatter(dailyAyah.numberInSurah)}</span>
                <div className="quran-inline-actions">
                  <button type="button" onClick={() => openReference(dailyAyah.surah.number, dailyAyah.numberInSurah)}><BookOpen size={15} />{copy.start}</button>
                  <button type="button" onClick={() => void copyAyah(dailyAyah, dailySurahName)}><Copy size={15} />{copy.copy}</button>
                </div>
              </div>
            </> : <div className="quran-loading-line">{copy.loading}</div>}
          </article>
          <article className="quran-progress-card">
            <div className="quran-section-kicker"><BookOpen size={16} />{copy.continue}</div>
            {account?.progress ? <>
              <div className="quran-last-position"><strong>{surahs?.find(item => item.number === account.progress?.surahNumber)?.name ?? `Surah ${account.progress.surahNumber}`}</strong><span>{copy.verses} {localeFormatter(account.progress.ayahNumber)}</span></div>
              <div className="quran-progress-track" role="progressbar" aria-label={locale === 'ar' ? 'آخر موضع في المصحف' : 'Last position in the Quran'} aria-valuemin={0} aria-valuemax={6236} aria-valuenow={currentPosition}><span style={{ width: `${Math.min(100, Math.round((currentPosition / 6236) * 100))}%` }} /></div>
              <button className="quran-text-button" type="button" onClick={() => openReference(account.progress!.surahNumber, account.progress!.ayahNumber)}>{copy.continue}<ArrowLeft size={15} /></button>
            </> : <><p className="quran-muted-copy">{user ? copy.start : copy.signIn}</p><button className="quran-text-button" type="button" onClick={() => openSurah(1)}>{copy.start}<ArrowLeft size={15} /></button></>}
            <div className="quran-daily-goal"><div><span>{copy.goal}</span><strong>{localeFormatter(pagesToday)} / {localeFormatter(dailyPageGoal)}</strong></div><div className="quran-progress-track"><span style={{ width: `${todayProgress}%` }} /></div></div>
          </article>
        </section>

        </>}
        {activeSection === 'topics' && <QuranTopics onOpen={openReference} locale={locale} />}
        {activeSection === 'sciences' && <QuranSciences onOpen={openReference} />}
          {(activeSection === 'tajweed' || activeSection === 'virtues') && <QuranStudyLibrary section={activeSection} onOpenReference={openReference} onPlayReference={(surah, ayah) => requestAudio(ayah, surah)} userId={user?.id} favorites={favoritesData?.items ?? []} onProgressChange={async (type, key, remove) => {
            if (!user) return false
            try {
              const response = await fetch('/api/favorites', { method: remove ? 'DELETE' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ itemType: type, itemKey: key }) })
              if (!response.ok) throw new Error()
              await mutateFavorites()
              return true
            } catch { notify('تعذر حفظ تقدم التجويد.'); return false }
          }} />}

        {activeSection === 'memory' && <section className="quran-personal-grid" id="quran-journey">
          <article className="quran-personal-card quran-journey-card">
            <SectionHeading icon={<Heart size={20} />} title={copy.stats} description={accountError ? copy.signIn : extraCopy.weekly} compact />
            <div className="quran-stat-grid">
              <StatItem value={journeyPages} label={copy.pages} locale={locale} />
              <StatItem value={journeyAyahs} label={copy.verses} locale={locale} />
              <StatItem value={currentJuz} label={locale === 'ar' ? 'الجزء عند آخر موضع' : 'Juz at last position'} locale={locale} />
              <StatItem value={memorizedCount} label={copy.memorization} locale={locale} />
              <StatItem value={account?.khatmas.filter(item => item.completedAt).length ?? 0} label={copy.khatma} locale={locale} />
            </div>
            {user ? <>
              <QuranActivityChart data={weekData} />
              <div className="quran-monthly-metrics"><div><span>{copy.pages} · {new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date())}</span><strong>{localeFormatter(pagesThisMonth)}</strong></div><div><span>{copy.listen} · {new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date())}</span><strong>{localeFormatter(Math.round(listeningThisMonth / 60))} min</strong></div></div>
            </> : <a className="quran-secondary-button" href={signInUrl}>{copy.signIn}</a>}
          </article>

          <article className="quran-personal-card quran-memorization-card">
            <SectionHeading icon={<BookOpen size={20} />} title={copy.memorization} description={copy.memorization} compact />
            <form className="quran-memory-form" onSubmit={addMemorization}>
              <label><span>{copy.index}</span><select value={surahNumber} onChange={event => setSurahNumber(Number(event.target.value))}>{surahs?.map(item => <option value={item.number} key={item.number}>{item.name}</option>)}</select></label>
              <div className="quran-range-fields"><label><span>من آية</span><input type="number" min="1" max={surah?.numberOfAyahs ?? 286} value={memoryStart} onChange={event => setMemoryStart(Number(event.target.value))} required /></label><label><span>إلى آية</span><input type="number" min={memoryStart} max={surah?.numberOfAyahs ?? 286} value={memoryEnd} onChange={event => setMemoryEnd(Number(event.target.value))} required /></label></div>
              <button className="quran-primary-button" type="submit">{copy.save}</button>
            </form>
            <div className="quran-memorization-list">{account?.memorization.slice(0, 5).map(item => <div className="quran-memory-row" key={item.id}><div><strong>{surahs?.find(entry => entry.number === item.surahNumber)?.name ?? `Surah ${item.surahNumber}`}</strong><span>{item.startAyah}–{item.endAyah} · {item.mastery}%</span><div className="quran-progress-track"><span style={{ width: `${item.mastery}%` }} /></div></div><button type="button" onClick={() => updateMemorization(item)}><Check size={15} />+25%</button></div>)}</div>
          </article>

          <article className="quran-personal-card quran-khatma-card">
            <SectionHeading icon={<Sparkles size={20} />} title={copy.khatma} description={copy.khatma} compact />
            {activeKhatma ? <div className="quran-active-khatma"><strong>{activeKhatma.name}</strong><span>{locale === 'ar' ? 'آخر موضع مسجل، وليس تأكيدًا لإتمام الصفحات:' : 'Last recorded position, not confirmed completion:'} {localeFormatter(activeKhatma.currentPage)} / 604 {copy.pages}</span><div className="quran-progress-track"><span style={{ width: `${activeKhatmaProgress}%` }} /></div><small>{Math.max(0, Math.ceil((new Date(`${activeKhatma.targetDate}T23:59:59`).getTime() - Date.now()) / 86_400_000))} {extraCopy.days}</small></div> : <button className="quran-secondary-button" type="button" onClick={() => setIsCreatingKhatma(value => !value)}>{copy.newKhatma}<ChevronDown size={15} /></button>}
            {isCreatingKhatma && <form className="quran-khatma-form" onSubmit={createKhatma}><label><span>{copy.khatma}</span><input value={khatmaName} maxLength={100} onChange={event => setKhatmaName(event.target.value)} required /></label><label><span>{copy.goal}</span><select value={khatmaDays} onChange={event => setKhatmaDays(Number(event.target.value))}><option value={30}>30 {extraCopy.days}</option><option value={60}>60 {extraCopy.days}</option><option value={90}>90 {extraCopy.days}</option></select></label><button className="quran-primary-button" type="submit">{copy.newKhatma}</button></form>}
            {account?.khatmas.filter(item => item.completedAt).length ? <div className="quran-completed-khatmas"><span>{extraCopy.completed}</span><strong>{account.khatmas.filter(item => item.completedAt).length}</strong></div> : null}
          </article>
        </section>}

        {activeSection === 'group' && <QuranKhatmaGroups locale={locale} userId={user?.id} returnPath={embedded ? '/#quran' : '/quran'} />}
        </div>

        {!embedded && <footer className="quran-footer"><a href="/">بصيرة</a><span>النص والروايات الصوتية من <a href="https://alquran.cloud" target="_blank" rel="noopener noreferrer">Al Quran Cloud</a>، والتفاسير من <a href="https://quran.com" target="_blank" rel="noopener noreferrer">Quran.com</a>.</span></footer>}
      </div>

      {!embedded && <a className="quran-back-top" href="#quran-title" aria-label="Back to top"><ArrowUp size={19} /></a>}
      {toast && <div className="quran-toast" role="status"><Check size={16} />{toast}</div>}
    </PlatformRoot>
  )
}

function SectionHeading({ icon, title, description, compact = false, id }: { icon: React.ReactNode; title: string; description: string; compact?: boolean; id?: string }) {
  return <div className={`quran-section-heading${compact ? ' is-compact' : ''}`}><span className="quran-heading-icon">{icon}</span><div><h2 id={id}>{title}</h2><p>{description}</p></div></div>
}

function StatItem({ value, label, locale }: { value: number; label: string; locale?: string }) {
  return <div className="quran-stat-item"><strong>{new Intl.NumberFormat(locale).format(value)}</strong><span>{label}</span></div>
}
