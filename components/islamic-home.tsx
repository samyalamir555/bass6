'use client'

import { useEffect, useMemo, useState } from 'react'
import useSWR from 'swr'
import { useRouter } from 'next/navigation'
import { authClient, useSession } from '@/lib/auth-client'
import type { SiteLanguage } from '@/lib/language'
import RamadanSky from '@/components/ramadan-sky'
import QuranExperience from '@/components/quran/quran-experience'
import type { QuranLocale } from '@/lib/quran/i18n'
import type { AdhkarResponse } from '@/lib/adhkar/types'
import AdhkarExperience from '@/components/adhkar/adhkar-experience'
import { tasbeehPhrases } from '@/lib/tasbeeh'
import {
  ArrowLeft, ArrowUp, BookOpen, Bookmark, Check, CloudSun, Compass, Copy,
  CircleDot, CirclePlus, Globe2, HandHeart, Heart, Landmark, Library, LogIn, MapPin,
  Menu, MessageCircle, Mic2, Moon, Play, Search, Send, Sparkles, Sun, Sunrise,
  Star, Sunset, UserRound, X,
  type LucideIcon,
} from 'lucide-react'

type SurahInfo = { number: number; name: string; englishName: string; numberOfAyahs: number; revelationType: string }
type IslamicData = { surahs: SurahInfo[]; timings: Record<string, string>; date: string; city: string; timezone: string }
const fetcher = async (url: string) => {
  const response = await fetch(url)
  const json = await response.json()
  if (!response.ok) throw new Error(json.error || 'تعذر تحميل البيانات')
  return json
}

const heroCopy: Record<SiteLanguage, { home: string; contact: string; about: string; login: string; welcome: string; tagline: string; search: string; quran: string; adhkar: string; prayer: string }> = {
  ar: { home: 'الصفحة الرئيسية', contact: 'تواصل معنا', about: 'حول بصيرة', login: 'تسجيل الدخول', welcome: 'مرحبًا بك في بصيرة', tagline: 'منصة إسلامية شاملة .. نور يضيء دربك', search: 'ابحث في الموقع...', quran: 'ابدأ مع القرآن', adhkar: 'الأذكار', prayer: 'مواقيت الصلاة' },
  en: { home: 'Home', contact: 'Contact us', about: 'About Basseera', login: 'Sign in', welcome: 'Welcome to Basseera', tagline: 'A complete Islamic platform · Light for your path', search: 'Search the site...', quran: 'Explore the Quran', adhkar: 'Daily adhkar', prayer: 'Prayer times' },
  fr: { home: 'Accueil', contact: 'Contact', about: 'À propos de Basseera', login: 'Connexion', welcome: 'Bienvenue sur Basseera', tagline: 'Une plateforme islamique complète · Lumière sur votre chemin', search: 'Rechercher sur le site...', quran: 'Découvrir le Coran', adhkar: 'Invocations', prayer: 'Horaires de prière' },
  de: { home: 'Startseite', contact: 'Kontakt', about: 'Über Basseera', login: 'Anmelden', welcome: 'Willkommen bei Basseera', tagline: 'Eine umfassende islamische Plattform · Licht auf deinem Weg', search: 'Website durchsuchen...', quran: 'Koran entdecken', adhkar: 'Adhkar', prayer: 'Gebetszeiten' },
}
const languageOptions: { code: SiteLanguage; label: string; badge: string }[] = [
  { code: 'ar', label: 'العربية', badge: 'ع' },
  { code: 'en', label: 'English', badge: 'EN' },
  { code: 'fr', label: 'Français', badge: 'FR' },
  { code: 'de', label: 'Deutsch', badge: 'DE' },
]
const normalizeSearch = (value: string) => value.normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').toLocaleLowerCase()
const surahLabel = (name: string) => /^سورة(?:\s|$)/u.test(normalizeSearch(name)) ? name : `سورة ${name}`

const categoryIcons: Record<string, LucideIcon> = {
  quran: BookOpen, adhkar: Moon, prayer: Landmark, duas: HandHeart, tasbeeh: CircleDot,
  stories: Star, qibla: Compass, library: Library, podcasts: Mic2, contact: MessageCircle,
}
const sectionIcons: Record<string, LucideIcon> = {
  categories: Compass, quran: BookOpen, adhkar: Moon, prayer: Landmark, qibla: Compass,
  tasbeeh: CircleDot, stories: Star, library: Library, scholars: BookOpen,
  duas: HandHeart, podcasts: Mic2, favorites: Heart, contact: MessageCircle,
}
const prayerIcons: Record<string, LucideIcon> = {
  Fajr: Sunrise, Sunrise: Sunrise, Dhuhr: Sun, Asr: CloudSun, Maghrib: Sunset, Isha: Moon,
}
const categories = [
  { icon: 'quran', title: 'القرآن الكريم', subtitle: 'اقرأ واستمع مع التفسير', href: '#quran' },
  { icon: 'adhkar', title: 'الأذكار', subtitle: 'أذكار الصباح والمساء', href: '#adhkar' },
  { icon: 'prayer', title: 'مواقيت الصلاة', subtitle: 'مواقيت دقيقة حسب مدينتك', href: '#prayer' },
  { icon: 'duas', title: 'الأدعية', subtitle: 'أدعية مأثورة من القرآن والسنة', href: '#duas' },
  { icon: 'tasbeeh', title: 'السبحة الإلكترونية', subtitle: 'عداد تسبيح بواجهة هادئة', href: '#tasbeeh' },
  { icon: 'stories', title: 'قصص الأنبياء', subtitle: 'كما وردت في القرآن الكريم', href: '#stories' },
  { icon: 'qibla', title: 'اتجاه القبلة', subtitle: 'حدد اتجاه القبلة بدقة', href: '#qibla' },
  { icon: 'library', title: 'الكتب والمؤلفون', subtitle: 'أمهات كتب التراث', href: '#library' },
  { icon: 'podcasts', title: 'البودكاست الإسلامي', subtitle: 'حلقات صوتية متنوعة', href: '#podcasts' },
  { icon: 'contact', title: 'تواصل معنا', subtitle: 'اقتراحاتك وملاحظاتك', href: '#contact' },
]
const stories = [
  { name: 'آدم', title: 'أبو البشر', text: 'أول الأنبياء والبشرية، خلقه الله من تراب وعلّمه الأسماء كلها.', ref: 'البقرة: 30–39' },
  { name: 'نوح', title: 'نبي الصبر', text: 'دعا قومه ألف سنة إلا خمسين عامًا، وصنع الفلك بأمر الله ونجا المؤمنون من الطوفان.', ref: 'هود: 25–49' },
  { name: 'إبراهيم', title: 'خليل الله', text: 'ابتُلي في إيمانه، ورفع قواعد البيت الحرام مع ابنه إسماعيل.', ref: 'البقرة: 124–132' },
  { name: 'موسى', title: 'كليم الله', text: 'أرسله الله إلى فرعون، وأيّده بالآيات، ونجّى بني إسرائيل.', ref: 'طه: 9–98' },
  { name: 'يوسف', title: 'الصديق', text: 'قصة الصبر والعفة والعفو، كما قصّها القرآن في سورة يوسف.', ref: 'سورة يوسف' },
  { name: 'محمد ﷺ', title: 'خاتم الأنبياء', text: 'رحمة للعالمين، أرسله الله بالهدى ودين الحق.', ref: 'الأحزاب: 40' },
]
const books = [
  { title: 'صحيح البخاري', author: 'الإمام محمد بن إسماعيل البخاري', category: 'الحديث الشريف', description: 'من أصح كتب الحديث النبوي، جمع فيه الإمام أحاديث صحيحة.' },
  { title: 'صحيح مسلم', author: 'الإمام مسلم بن الحجاج', category: 'الحديث الشريف', description: 'كتاب جامع للأحاديث النبوية الصحيحة، مرتب على الأبواب.' },
  { title: 'رياض الصالحين', author: 'الإمام يحيى بن شرف النووي', category: 'الأخلاق والرقائق', description: 'كتاب جامع في الآداب والأذكار والرقائق من أشهر كتب التراث.' },
  { title: 'تفسير ابن كثير', author: 'الحافظ ابن كثير الدمشقي', category: 'التفسير', description: 'من أشهر كتب تفسير القرآن بالمأثور.' },
  { title: 'الأربعون النووية', author: 'الإمام النووي', category: 'الحديث الشريف', description: 'أربعون حديثًا جامعة لأصول الدين ومقاصده.' },
  { title: 'الموطأ', author: 'الإمام مالك بن أنس', category: 'الحديث والفقه', description: 'من أمهات كتب الحديث والفقه الإسلامي.' },
]
const scholars = [
  { name: 'الإمام أحمد الطيب', role: 'شيخ الأزهر الشريف', years: '2010 – الآن', bio: 'شيخ الجامع الأزهر ورئيس هيئة كبار العلماء، من دعاة الوسطية والحوار.' },
  { name: 'الشيخ محمد متولي الشعراوي', role: 'إمام وداعية ومفسر القرآن', years: '1911 – 1998م', bio: 'من أشهر علماء الأزهر في العصر الحديث، عُرف بخواطره حول تفسير القرآن.' },
  { name: 'الإمام محمد عبده', role: 'عالم ومصلح', years: '1849 – 1905م', bio: 'من أعلام الإصلاح والفكر الإسلامي في مصر والعالم العربي.' },
  { name: 'الإمام النووي', role: 'محدّث وفقيه', years: '1233 – 1277م', bio: 'من كبار علماء الحديث والفقه، وله مؤلفات نافعة مشهورة.' },
]
const podcasts = [
  { title: 'قصص الأنبياء', presenter: 'نخبة من الدعاة', duration: '30 دقيقة', tag: 'قصص', description: 'سلسلة صوتية تروي قصص أنبياء الله مع الدروس والعبر.' },
  { title: 'أسماء الله الحسنى', presenter: 'نخبة من العلماء', duration: '25 دقيقة', tag: 'عقيدة', description: 'تعرّف إلى أسماء الله الحسنى وأثرها في حياة المسلم.' },
  { title: 'الرقائق وتزكية النفس', presenter: 'الشيخ محمد الغزالي', duration: '50 دقيقة', tag: 'تزكية', description: 'حديث القلب في تهذيب النفس والتقرب إلى الله.' },
]
const categoriesList = ['اقتراح محتوى', 'تصحيح خطأ', 'سؤال ديني', 'اقتراح كتاب', 'شكر وتقدير', 'مشكلة تقنية', 'اقتراح عام']
const prayerLabels: [string, string, string][] = [
  ['Fajr', 'الفجر', 'Fajr'], ['Sunrise', 'الشروق', 'Sunrise'], ['Dhuhr', 'الظهر', 'Dhuhr'],
  ['Asr', 'العصر', 'Asr'], ['Maghrib', 'المغرب', 'Maghrib'], ['Isha', 'العشاء', 'Isha'],
]

export default function IslamicHome({ initialTheme, initialLanguage, initialCount, initialTarget, initialDhikr, initialQuranLocale, initialSurah, initialAyah, isAdmin }: { initialTheme: 'light' | 'dark'; initialLanguage: SiteLanguage; initialCount: number; initialTarget: number; initialDhikr: string; initialQuranLocale: QuranLocale; initialSurah: number; initialAyah: number | null; isAdmin: boolean }) {
  const router = useRouter()
  const [theme, setTheme] = useState(initialTheme)
  const [language, setLanguage] = useState<SiteLanguage>(initialLanguage)
  const [languageOpen, setLanguageOpen] = useState(false)
  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
  }, [language])
  const copy = heroCopy[language]
  const { data: sessionData } = useSession()
  const user = sessionData?.user
  const { data: favoritesData, mutate: mutateFavorites } = useSWR<{ items: { itemType: string; itemKey: string }[] }>(user ? '/api/favorites' : null, fetcher)
  const saved = favoritesData?.items.map(item => item.itemKey) ?? []
  const { data: adhkarPreview } = useSWR<AdhkarResponse>('/api/adhkar?group=daily&limit=3', fetcher)
  const { data: duaPreview } = useSWR<AdhkarResponse>('/api/adhkar?group=duas&type=dua&limit=3', fetcher)
  const [city, setCity] = useState('Tripoli')
  const { data: live, error: liveError } = useSWR<IslamicData>(`/api/islamic-data?city=${city}`, fetcher, { refreshInterval: 30 * 60 * 1000 })
  const [currentMinute, setCurrentMinute] = useState<number | null>(null)
  useEffect(() => {
    const updateCurrentMinute = () => setCurrentMinute(Math.floor(Date.now() / 60000))
    updateCurrentMinute()
    const interval = window.setInterval(updateCurrentMinute, 60000)
    return () => window.clearInterval(interval)
  }, [])
  const [count, setCount] = useState(initialCount)
  const [activeDhikr, setActiveDhikr] = useState(initialDhikr)
  const [target, setTarget] = useState(initialTarget)
  const [search, setSearch] = useState('')
  const [toast, setToast] = useState('')
  const [category, setCategory] = useState(categoriesList[0])
  const [message, setMessage] = useState('')
  const [whatsappShareUrl, setWhatsappShareUrl] = useState('')
  const [sending, setSending] = useState(false)
  const [bearing, setBearing] = useState<number | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const normalizedSearch = normalizeSearch(search.trim())
  const filteredBooks = useMemo(() => books.filter(book => normalizeSearch(`${book.title} ${book.author} ${book.category} ${book.description}`).includes(normalizedSearch)), [normalizedSearch])
  const filteredStories = useMemo(() => stories.filter(story => normalizeSearch(`${story.name} ${story.title} ${story.text}`).includes(normalizedSearch)), [normalizedSearch])
  const searchResults = useMemo(() => {
    if (!normalizedSearch) return []
    const categoryResults = categories
      .filter(item => normalizeSearch(`${item.title} ${item.subtitle}`).includes(normalizedSearch))
      .map(item => ({ label: item.title, detail: item.subtitle, href: item.href }))
    const bookResults = books
      .filter(item => normalizeSearch(`${item.title} ${item.author}`).includes(normalizedSearch))
      .map(item => ({ label: item.title, detail: item.author, href: '#library' }))
    const dhikrResults = (adhkarPreview?.items ?? [])
      .filter(item => normalizeSearch(`${item.title} ${item.arabicText} ${item.source}`).includes(normalizedSearch))
      .map(item => ({ label: item.title, detail: item.source, href: `#adhkar` }))
    const duaResults = (duaPreview?.items ?? [])
      .filter(item => normalizeSearch(`${item.title} ${item.arabicText} ${item.source}`).includes(normalizedSearch))
      .map(item => ({ label: item.title, detail: item.source, href: `#duas` }))
    const surahResults = (live?.surahs ?? [])
      .filter(item => normalizeSearch(`${item.name} ${item.englishName}`).includes(normalizedSearch))
      .map(item => ({ label: surahLabel(item.name), detail: `${item.numberOfAyahs} آية`, href: '#quran' }))
    return [...categoryResults, ...bookResults, ...dhikrResults, ...duaResults, ...surahResults].slice(0, 6)
  }, [normalizedSearch, search, live?.surahs, adhkarPreview?.items, duaPreview?.items])
  const nextPrayer = useMemo(() => {
    if (!live?.timings) return null
    if (currentMinute === null) return { key: 'Fajr', name: 'الفجر', time: live.timings.Fajr ?? '—:—', countdown: '—:—' }
    const cityTime = new Intl.DateTimeFormat('en-GB', {
      timeZone: live.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(new Date(currentMinute * 60000))
    const [hour, minute] = cityTime.split(':').map(Number)
    const nowInCity = hour * 60 + minute
    const availablePrayers = prayerLabels
      .filter(([key]) => key !== 'Sunrise')
      .map(([key, name]) => {
        const time = live.timings[key]?.match(/\d{1,2}:\d{2}/)?.[0] ?? '00:00'
        const [prayerHour, prayerMinute] = time.split(':').map(Number)
        return { key, name, time, minutes: prayerHour * 60 + prayerMinute }
      })
    const next = availablePrayers.find(prayer => prayer.minutes > nowInCity) ?? availablePrayers[0]
    const remaining = (next.minutes - nowInCity + 1440) % 1440 || 1440
    return { ...next, countdown: `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}` }
  }, [live, currentMinute])

  const notify = (text: string) => {
    setToast(text)
    window.setTimeout(() => setToast(''), 2400)
  }
  const toggleSaved = async (item: string) => {
    if (!user) {
      notify('سجّل الدخول لحفظ المفضلة ومزامنتها عبر أجهزتك')
      router.push('/sign-in?next=%2F%23saved')
      return
    }
    const itemType = books.some(book => book.title === item) ? 'book' : 'dua'
    const method = saved.includes(item) ? 'DELETE' : 'POST'
    try {
      const response = await fetch('/api/favorites', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemType, itemKey: item }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      await mutateFavorites()
      notify(method === 'DELETE' ? 'أزيل من مفضلتك' : 'حُفظ في مفضلتك')
    } catch {
      notify('تعذر تحديث المفضلة الآن. حاول مرة أخرى.')
    }
  }
  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      notify('نُسخ النص بنجاح')
    } catch {
      notify('تعذر النسخ على هذا المتصفح')
    }
  }
  const submitSuggestion = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const shareWindow = window.open('about:blank', '_blank')
    if (shareWindow) shareWindow.opener = null
    setSending(true)
    try {
      const response = await fetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, message }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      const shareText = `رسالة إلى منصة بصيرة (${category}): ${message.trim()}`
      const shareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`
      setWhatsappShareUrl(shareUrl)
      if (shareWindow && !shareWindow.closed) shareWindow.location.href = shareUrl
      setMessage('')
      notify('حُفظ اقتراحك في قاعدة البيانات، وجهّزنا رسالة واتساب')
    } catch (error) {
      if (shareWindow && !shareWindow.closed) shareWindow.close()
      notify(error instanceof Error ? error.message : 'تعذر إرسال الرسالة')
    } finally {
      setSending(false)
    }
  }
  const findQibla = () => {
    if (!navigator.geolocation) return notify('الموقع الجغرافي غير مدعوم في متصفحك')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const lat1 = coords.latitude * Math.PI / 180
      const lat2 = 21.4225 * Math.PI / 180
      const delta = (39.8262 - coords.longitude) * Math.PI / 180
      const y = Math.sin(delta) * Math.cos(lat2)
      const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(delta)
      setBearing((Math.atan2(y, x) * 180 / Math.PI + 360) % 360)
    }, () => notify('اسمح بالوصول إلى موقعك لحساب اتجاه القبلة'), { enableHighAccuracy: true, timeout: 10000 })
  }
  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light'
    document.documentElement.dataset.theme = next
    const cookieAttributes = window.location.protocol === 'https:' ? 'SameSite=None; Secure' : 'SameSite=Lax'
    document.cookie = `basseera-theme=${next}; Path=/; Max-Age=31536000; ${cookieAttributes}`
    setTheme(next)
  }
  const selectLanguage = (next: SiteLanguage) => {
    setLanguage(next)
    setLanguageOpen(false)
    document.documentElement.lang = next
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr'
    const cookieAttributes = window.location.protocol === 'https:' ? 'SameSite=None; Secure' : 'SameSite=Lax'
    document.cookie = `basseera-language=${next}; Path=/; Max-Age=31536000; ${cookieAttributes}`
  }
  const saveTasbeeh = () => {
    const cookieAttributes = window.location.protocol === 'https:' ? 'SameSite=None; Secure' : 'SameSite=Lax'
    const phraseIndex = tasbeehPhrases.indexOf(activeDhikr as (typeof tasbeehPhrases)[number])
    document.cookie = `basseera-tasbeeh-count=${count}; Path=/; Max-Age=31536000; ${cookieAttributes}`
    document.cookie = `basseera-tasbeeh-target=${target}; Path=/; Max-Age=31536000; ${cookieAttributes}`
    document.cookie = `basseera-tasbeeh-phrase=${phraseIndex < 0 ? 0 : phraseIndex}; Path=/; Max-Age=31536000; ${cookieAttributes}`
    notify('تم حفظ الذكر والعدد على هذا الجهاز')
  }
  const goToFirstSearchResult = () => {
    const firstResult = searchResults[0]
    if (!firstResult) return
    window.location.hash = firstResult.href.slice(1)
    setSearch('')
  }
  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      event.preventDefault()
      return
    }
    event.preventDefault()
    goToFirstSearchResult()
  }

  return (
    <main className="site-shell">
      <RamadanSky />
      <header className="topbar">
        <a className="brand" href="#home" aria-label="بصيرة - الصفحة الرئيسية"><span className="brand-word">بصيرة</span></a>
        <button className="mobile-menu icon-button" aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
        <nav className={`nav-links ${menuOpen ? 'nav-open' : ''}`} aria-label="القائمة الرئيسية" dir={language === 'ar' ? 'rtl' : 'ltr'}>
          <a href="#home" onClick={() => setMenuOpen(false)}>{copy.home}</a>
          <a href="#contact" onClick={() => setMenuOpen(false)}>{copy.contact}</a>
          <a href="#about" onClick={() => setMenuOpen(false)}>{copy.about}</a>
        </nav>
        <span className="nav-divider" aria-hidden="true" />
        <div className="nav-actions" dir="ltr">
          {user ? <><span dir="rtl" className="login-pill"><UserRound className="icon-green" size={18} /> {user.name}</span><button className="nav-icon" type="button" onClick={() => void authClient.signOut().then(() => router.refresh())}>تسجيل الخروج</button></> : <a dir="rtl" className="login-pill" href="/sign-in?next=%2Fprofile"><UserRound className="icon-green" size={18} /> {copy.login}</a>}
          <span className="action-divider" aria-hidden="true" />
          <div className="nav-icons" dir="ltr">
            <a className="nav-icon" href="#saved" aria-label="المفضلة" title="المفضلة"><Heart className="icon-clay" size={20} /></a>
            <button className="round-tool" aria-label={theme === 'dark' ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'} title={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'} onClick={toggleTheme}>{theme === 'dark' ? <Moon className="icon-gold" size={20} /> : <Sun className="icon-gold" size={20} />}</button>
            <div className="language-switcher">
              <button className="language-trigger" aria-label="اختيار اللغة" aria-haspopup="listbox" aria-expanded={languageOpen} title="اختيار اللغة" onClick={() => setLanguageOpen(open => !open)}><Globe2 className="icon-teal" size={21} /></button>
              {languageOpen && <div className="language-menu" role="listbox" aria-label="اللغات المتاحة">{languageOptions.map(option => <button className="language-option" key={option.code} role="option" aria-selected={language === option.code} onClick={() => selectLanguage(option.code)}><span className="language-check">{language === option.code && <Check size={15} />}</span><span className="language-name">{option.label}</span><span className={`language-badge badge-${option.code}`}>{option.badge}</span></button>)}<button className="language-more" type="button" onClick={() => notify('ستضاف لغات أخرى قريبًا')}>المزيد من اللغات <CirclePlus size={19} /></button></div>}
            </div>
          </div>
        </div>
      </header>

      <section className="hero" id="home" dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <div className="hero-content">
          <h1>{copy.welcome}</h1>
          <div className="hero-divider" aria-hidden="true"><span /></div>
          <p className="hero-subtitle">{copy.tagline}</p>
          <form className="hero-search" role="search" aria-label={copy.search} onSubmit={event => { event.preventDefault(); goToFirstSearchResult() }}>
            <input aria-label={copy.search} aria-expanded={normalizedSearch.length > 0} aria-controls="site-search-results" placeholder={copy.search} value={search} onChange={event => setSearch(event.target.value)} onKeyDown={handleSearchKeyDown} />
            <button type="submit" aria-label="بحث في الموقع"><Search size={20} /></button>
            {normalizedSearch && <div className="hero-search-results" id="site-search-results" role="listbox" aria-label="نتائج البحث">{searchResults.length ? searchResults.map((result, index) => <a href={result.href} role="option" aria-selected={index === 0} key={`${result.href}-${result.label}-${index}`} onClick={() => setSearch('')}><span><strong>{result.label}</strong><small>{result.detail}</small></span><ArrowLeft size={16} /></a>) : <p>لا توجد نتائج مطابقة.</p>}</div>}
          </form>
          <div className="hero-quick" aria-label="وصول سريع"><a href="#quran"><BookOpen className="icon-green" size={16} />{copy.quran}</a><a href="#adhkar"><Moon className="icon-olive" size={16} />{copy.adhkar}</a><a href="#prayer"><Landmark className="icon-gold" size={16} />{copy.prayer}</a></div>
        </div>
      </section>

      <section className="section category-section" aria-labelledby="categories-title">
        <SectionTitle icon="categories" title="أقسام المنصة" subtitle="اختر القسم الذي تريد" id="categories-title" />
        <div className="category-grid">{categories.map(item => <a className="category-card" key={item.title} href={item.href}><span className={`category-icon icon-${item.icon}`}>{(() => { const Icon = categoryIcons[item.icon]; return <Icon size={20} strokeWidth={1.8} /> })()}</span><span className="category-copy"><strong>{item.title}</strong><small>{item.subtitle}</small></span><ArrowLeft className="card-arrow" size={17} /></a>)}</div>
      </section>

      <section className="quran-home-section" id="quran" aria-label="القرآن الكريم">
        <QuranExperience initialLocale={initialQuranLocale} controlledLocale={language} initialTheme={initialTheme} initialSurah={initialSurah} initialAyah={initialAyah} isAdmin={isAdmin} embedded />
      </section>

      <section className="section adhkar-section" id="adhkar" aria-labelledby="home-adhkar-title">
        <SectionTitle icon="adhkar" title="الأذكار" subtitle="تصفّح الأذكار اليومية ومواقف الحياة مع مصادرها" id="home-adhkar-title" />
        <AdhkarExperience isAdmin={isAdmin} embedded initialGroup="all" />
      </section>

      <section className="section duas-section" id="duas" aria-labelledby="home-duas-title">
        <SectionTitle icon="duas" title="الأدعية المأثورة" subtitle="أدعية القرآن والسنة مع مصادرها وتوثيقها" id="home-duas-title" />
        <AdhkarExperience isAdmin={isAdmin} embedded initialGroup="duas" />
      </section>

      <section className="section tasbeeh-section" id="tasbeeh">
        <SectionTitle icon="tasbeeh" title="السبحة الإلكترونية" subtitle="عدادٌ بسيط لذكرك اليومي" />
        <div className="dhikr-chips">{tasbeehPhrases.map(text => <button key={text} className={activeDhikr === text ? 'chip chip-active' : 'chip'} onClick={() => { setActiveDhikr(text); setCount(0) }}>{text}</button>)}</div>
        <div className="tasbeeh-board"><div className="tasbeeh-panel"><p className="arabic-dhikr">{activeDhikr}</p><p className="muted">اضغط على العدّاد للتسبيح</p><label className="target-control">الهدف <input type="number" min="1" max="999" value={target} onChange={event => setTarget(Math.min(999, Math.max(1, Number(event.target.value))))} /> مرة</label><button className="tasbeeh-button" aria-label="زيادة عداد التسبيح" onClick={() => { const next = count >= target ? 0 : count + 1; setCount(next); if (next === target) notify('أتممت العدد، تقبّل الله منك') }}><span>{count}</span><small>من {target}</small></button><div className="tasbeeh-actions"><button className="text-button" onClick={() => setCount(0)}>تصفير العداد <span aria-hidden="true">↻</span></button><button className="text-button" onClick={saveTasbeeh}><Bookmark size={14} /> حفظ العدد</button></div></div></div>
      </section>

      <section className="section prayer-section" id="prayer">
        <SectionTitle icon="prayer" title="مواقيت الصلاة" subtitle="مواقيت يومية حسب المدينة · تُجلب من خدمة المواقيت" />
        <div className="prayer-location"><label><MapPin size={15} /><span className="sr-only">المدينة</span><select value={city} onChange={event => setCity(event.target.value)}><option value="Tripoli">طرابلس</option><option value="Benghazi">بنغازي</option><option value="Cairo">القاهرة</option><option value="Riyadh">الرياض</option><option value="Makkah">مكة المكرمة</option></select></label><span className="date-pill">{live?.date ? `التاريخ الهجري: ${live.date}` : 'حساب المواقيت المحلي'}</span></div>
        {liveError && <p className="inline-error">تعذّر تحميل المواقيت الآن. تأكد من اتصال الإنترنت.</p>}
        <div className="prayer-layout"><div className="prayer-list">{prayerLabels.map(([key, name, icon]) => {
          const Icon = prayerIcons[icon]
          const isNextPrayer = key === nextPrayer?.key
          return <div className={`prayer-row ${isNextPrayer ? 'prayer-next' : ''}`} key={key}><span className="prayer-name"><span className={`prayer-icon icon-${key.toLowerCase()}`}><Icon size={17} /></span>{name}</span><time>{live?.timings?.[key] ?? '—:—'}</time><span className="prayer-source">{isNextPrayer ? 'الصلاة القادمة' : 'بتوقيت المدينة'}</span></div>
        })}</div><div className="next-prayer-card"><span className="small-tag">الصلاة القادمة</span><strong className="next-prayer-name">{nextPrayer?.name ?? 'مواقيت اليوم'}</strong><span className="next-prayer-time">{nextPrayer?.time ?? '—:—'}</span><span className="muted">مدينة {city === 'Tripoli' ? 'طرابلس' : city === 'Benghazi' ? 'بنغازي' : city === 'Cairo' ? 'القاهرة' : city === 'Riyadh' ? 'الرياض' : 'مكة المكرمة'}</span><span className="date-pill">{nextPrayer ? `المتبقي: ${nextPrayer.countdown}` : 'طريقة الحساب: رابطة العالم الإسلامي'}</span></div></div>
      </section>

      <section className="section qibla-section" id="qibla"><SectionTitle icon="qibla" title="اتجاه القبلة" subtitle="حدد اتجاه القبلة من موقعك الجغرافي" /><div className="qibla-card"><div className="compass" style={{ transform: bearing === null ? undefined : `rotate(${bearing}deg)` }}><Compass size={72} strokeWidth={1.2} /><span>▲</span></div><div className="qibla-copy"><strong>{bearing === null ? 'اضغط لتحديد اتجاه القبلة' : `اتجه نحو مكة المكرمة · ${Math.round(bearing)}°`}</strong><p>{bearing === null ? 'يُستخدم موقعك الحالي لحساب الاتجاه فقط' : 'الاتجاه محسوب من موقعك إلى الكعبة المشرفة'}</p><button className="button button-gold" onClick={findQibla}><Compass size={17} /> تحديد القبلة</button></div></div></section>

      <section className="section stories-section" id="stories">
        <SectionTitle icon="stories" title="قصص الأنبياء" subtitle="قصص الأنبياء والرسل كما وردت في القرآن الكريم" />
        <div className="story-grid">{filteredStories.map(story => <article className="story-card" key={story.name}><div className="story-card-top"><BookOpen className="icon-green" size={19} /><span className="small-tag">{story.title}</span></div><h3>{story.name} <small>عليه السلام</small></h3><p>{story.text}</p><div className="card-footer"><span>{story.ref}</span><a className="text-link" href="#quran">اقرأ الآيات <ArrowLeft size={14} /></a></div></article>)}</div>
        {filteredStories.length === 0 && <p className="empty-state">لا توجد نتائج مطابقة في قصص الأنبياء.</p>}
      </section>

      <section className="section library-section" id="library"><SectionTitle icon="library" title="الكتب الإسلامية" subtitle="أمهات كتب التراث الإسلامي" />{search && <p className="search-summary">نتائج البحث عن «{search}» · {filteredBooks.length} كتاب</p>}<div className="book-grid">{filteredBooks.map(book => <article className="book-card" key={book.title}><button className={`bookmark-button ${saved.includes(book.title) ? 'is-saved' : ''}`} aria-label={`${saved.includes(book.title) ? 'إزالة' : 'حفظ'} ${book.title}`} onClick={() => toggleSaved(book.title)}><Bookmark size={18} fill={saved.includes(book.title) ? 'currentColor' : 'none'} /></button><span className="book-icon"><BookOpen className="icon-green" size={24} /></span><div><span className="small-tag">{book.category}</span><h3>{book.title}</h3><strong>{book.author}</strong><p>{book.description}</p></div></article>)}</div>{filteredBooks.length === 0 && <p className="empty-state">لا توجد نتائج مطابقة في المكتبة.</p>}</section>

      <section className="section scholars-section"><SectionTitle icon="scholars" title="علماء الأزهر" subtitle="شيوخ وعلماء الأزهر الشريف عبر العصور" /><div className="scholar-grid">{scholars.map(scholar => <article className="scholar-card" key={scholar.name}><span className="initials">{scholar.name.slice(0, 1)}</span><div><h3>{scholar.name}</h3><span className="scholar-years">{scholar.role} · {scholar.years}</span><p>{scholar.bio}</p><button className="text-link" onClick={() => notify(`نبذة تعريفية: ${scholar.bio}`)}>عرض نبذة العالم <ArrowLeft size={14} /></button></div></article>)}</div></section>

      <section className="section podcasts-section" id="podcasts"><SectionTitle icon="podcasts" title="البودكاست الإسلامي" subtitle="حلقات صوتية متنوعة" /><div className="podcast-grid">{podcasts.map(podcast => <article className="podcast-card" key={podcast.title}><span className="podcast-icon"><Mic2 size={28} /></span><div className="podcast-copy"><h3>{podcast.title}</h3><strong>{podcast.presenter}</strong><p>{podcast.description}</p><span className="podcast-meta">{podcast.tag} · {podcast.duration}</span></div><button className="play-button" aria-label={`تشغيل ${podcast.title}`} onClick={() => notify('لا يتوفر ملف صوتي لهذه الحلقة حاليًا')}><Play size={19} /></button></article>)}</div></section>

      <section className="section saved-section" id="saved"><SectionTitle icon="favorites" title="المفضلة" subtitle="محتواك المحفوظ والمتزامن مع حسابك" />{saved.length ? <div className="saved-items">{saved.map(item => <span className="saved-pill" key={item}><Heart size={14} fill="currentColor" />{item}<button aria-label={`إزالة ${item}`} onClick={() => toggleSaved(item)}><X size={14} /></button></span>)}</div> : <div className="saved-card"><span className="saved-lock"><Bookmark size={27} /></span><h3>احفظ ما تحب من المحتوى</h3><p>استخدم رمز الحفظ بجوار الكتاب أو الدعاء لإضافته إلى قائمتك.</p><a className="button button-outline" href={user ? '#library' : '/sign-in?next=%2F%23saved'}>{user ? <><Library size={17} /> تصفح المكتبة</> : <><LogIn size={17} /> سجّل الدخول لحفظ المفضلة</>}</a></div>}</section>

      <section className="section contact-section" id="contact"><SectionTitle icon="contact" title="تواصل معنا" subtitle="اكتب رسالتك أو اقتراحك" /><div className="contact-wrap"><div className="contact-intro"><MessageCircle size={28} /><h3>يسعدنا سماع رأيك</h3><p>يُحفظ اقتراحك في قاعدة البيانات، ويمكنك بعد ذلك مشاركته عبر واتساب.</p><span>نراجع ملاحظاتكم لتحسين المحتوى والتجربة.</span></div><form className="contact-form" onSubmit={submitSuggestion}><label>نوع الرسالة<select value={category} onChange={event => setCategory(event.target.value)}>{categoriesList.map(value => <option key={value}>{value}</option>)}</select></label><label>رسالتك<textarea value={message} onChange={event => { setMessage(event.target.value); setWhatsappShareUrl('') }} required minLength={5} maxLength={2000} placeholder="اكتب اقتراحك أو ملاحظتك هنا..." /></label><div className="form-bottom"><span>{message.length} / 2000 حرف</span><button className="button button-gold" type="submit" disabled={sending || message.trim().length < 5}>{sending ? 'جارٍ الحفظ...' : 'إرسال عبر واتساب'} <Send size={16} /></button></div><span className="form-note">بإرسال الرسالة، تُحفظ في قاعدة بيانات بصيرة وتُفتح مشاركة واتساب.</span>{whatsappShareUrl && <a className="whatsapp-share-link" href={whatsappShareUrl} target="_blank" rel="noopener noreferrer">فتح مشاركة واتساب</a>}</form></div></section>

      <footer className="footer" id="about"><a href="#home" className="brand"><span className="brand-word">بصيرة</span></a><p>منصة للمحتوى الإسلامي الموثوق · نفع الله بها</p><div className="footer-links">{categories.slice(0, 6).map(item => <a href={item.href} key={item.title}>{item.title}</a>)}</div><span className="copyright">© 2026 منصة بصيرة · جميع الحقوق محفوظة</span></footer>
      <a className="back-top" href="#home" aria-label="العودة إلى الأعلى"><ArrowUp size={21} /></a>
      {toast && <div className="toast" role="status"><Check size={16} />{toast}</div>}
    </main>
  )
}

function SectionTitle({ icon, title, subtitle, id }: { icon: string; title: string; subtitle: string; id?: string }) {
  const Icon = sectionIcons[icon]
  return <div className="section-title"><h2 id={id}><span className={`section-symbol icon-${icon}`}><Icon size={27} strokeWidth={1.7} /></span>{title}</h2><span className="title-underline" /><p>{subtitle}</p></div>
}
