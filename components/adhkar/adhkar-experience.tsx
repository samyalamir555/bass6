'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import useSWRInfinite from 'swr/infinite'
import { ArrowRight, BookHeart, Minus, Plus, Search, Settings, ShieldCheck } from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import AdhkarItemCard from '@/components/adhkar/adhkar-item-card'
import type { AdhkarCategory, AdhkarResponse } from '@/lib/adhkar/types'

const groupOptions = [
  { value: 'daily', label: 'الأذكار اليومية' },
  { value: 'life', label: 'مواقف الحياة' },
  { value: 'all', label: 'كل التصنيفات' },
  { value: 'favorites', label: 'مفضلتي' },
] as const

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('تعذر تحميل الأذكار.')
  return response.json() as Promise<T>
}

export default function AdhkarExperience({ isAdmin, embedded = false, initialGroup = 'daily' }: { isAdmin: boolean; embedded?: boolean; initialGroup?: 'daily' | 'life' | 'all' }) {
  const { data: sessionData } = useSession()
  const user = sessionData?.user
  const { data: favoriteData, mutate: refreshFavorites } = useSWR<{ items: { itemType: string; itemKey: string }[] }>(user ? '/api/favorites' : null, fetchJson)
  const [guestFavorites, setGuestFavorites] = useState<string[]>([])
  const [group, setGroup] = useState<string>(initialGroup)
  const [categorySlug, setCategorySlug] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [visibleCount, setVisibleCount] = useState(6)
  const [showDiacritics, setShowDiacritics] = useState(true)
  const [textSize, setTextSize] = useState(0)
  const [showDisplaySettings, setShowDisplaySettings] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    try {
      const value: unknown = JSON.parse(window.localStorage.getItem('basseera-adhkar-favorites') ?? '[]')
      if (Array.isArray(value)) setGuestFavorites(value.filter((id): id is string => typeof id === 'string').slice(0, 100))
    } catch {
      setGuestFavorites([])
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 220)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const requestedCategory = params.get('category')
    if (requestedCategory) setCategorySlug(requestedCategory)
    const requestedQuery = params.get('q')
    if (requestedQuery) setSearch(requestedQuery)
  }, [])

  const favoriteIds = useMemo(() => user
    ? (favoriteData?.items ?? []).filter(item => item.itemType === 'adhkar').map(item => item.itemKey)
    : guestFavorites, [favoriteData?.items, guestFavorites, user])

  const requestUrl = useMemo(() => {
    const params = new URLSearchParams({ group, limit: '50' })
    if (categorySlug) params.set('category', categorySlug)
    if (group === 'favorites') params.set('favorites', favoriteIds.join(','))
    return `/api/adhkar?${params.toString()}`
  }, [group, categorySlug, favoriteIds])

  const getPageKey = (pageIndex: number, previousPage: AdhkarResponse | null) => {
    if (previousPage && !previousPage.hasMore) return null
    return `${requestUrl}&page=${pageIndex + 1}`
  }
  const { data: pages, error, isLoading, mutate, size, setSize } = useSWRInfinite<AdhkarResponse>(getPageKey, fetchJson)
  const data = pages?.[0]
  const categories: AdhkarCategory[] = data?.categories ?? []
  const visibleCategories = categories.filter(category => group === 'all' || group === 'favorites' || category.groupSlug === group)
  const items = useMemo(() => (pages ?? []).flatMap(page => page.items), [pages])
  const visibleItems = items.slice(0, visibleCount)
  const maxVisibleCount = data?.total ?? items.length
  const hasMorePages = pages?.length ? Boolean(pages[pages.length - 1]?.hasMore) : false
  const categoryLabels = useMemo(() => new Map(categories.map(category => [category.slug, category.label])), [categories])

  useEffect(() => setVisibleCount(6), [requestUrl])

  const showMore = () => {
    const nextCount = Math.min(maxVisibleCount, visibleCount + 6)
    if (nextCount > items.length && hasMorePages) void setSize(size + 1)
    setVisibleCount(nextCount)
  }

  const notify = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2600)
  }

  const changeGroup = (nextGroup: string) => {
    setGroup(nextGroup)
    setCategorySlug('')
  }

  const toggleFavorite = async (itemId: string) => {
    const isSaved = favoriteIds.includes(itemId)
    if (!user) {
      const next = isSaved ? guestFavorites.filter(id => id !== itemId) : [...guestFavorites, itemId].slice(-100)
      setGuestFavorites(next)
      try {
        window.localStorage.setItem('basseera-adhkar-favorites', JSON.stringify(next))
        notify(isSaved ? 'أزيل من المفضلة' : 'حُفظ في مفضلتك على هذا الجهاز')
      } catch {
        notify('تعذر حفظ المفضلة في هذا المتصفح')
      }
      return
    }

    try {
      const response = await fetch('/api/favorites', {
        method: isSaved ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemType: 'adhkar', itemKey: itemId }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'تعذر تحديث المفضلة.')
      await Promise.all([refreshFavorites(), mutate()])
      notify(isSaved ? 'أزيل من المفضلة' : 'حُفظ في مفضلتك وتتم مزامنته مع حسابك')
    } catch (favoriteError) {
      notify(favoriteError instanceof Error ? favoriteError.message : 'تعذر تحديث المفضلة.')
    }
  }

  const Root = embedded ? 'div' : 'main'

  return (
    <Root dir="rtl" className={embedded ? 'flex flex-col gap-6 text-foreground' : 'min-h-dvh bg-background px-4 pb-20 pt-8 text-foreground md:px-8 md:pt-12'}>
      <div className={embedded ? 'flex flex-col gap-6' : 'mx-auto flex max-w-6xl flex-col gap-8'}>
        {!embedded && <header className="flex flex-col gap-6 border-b border-border pb-7 md:flex-row md:items-end md:justify-between">
          <div className="flex max-w-3xl flex-col gap-3">
            <Link href="/" className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary"><ArrowRight aria-hidden="true" size={17} /> العودة إلى بصيرة</Link>
            <p className="text-sm font-bold tracking-wide text-primary">مكتبة بصيرة · القرآن والسنة</p>
            <h1 className="text-balance text-4xl font-bold leading-tight tracking-tight md:text-5xl">الأذكار</h1>
            <p className="max-w-2xl text-pretty leading-relaxed text-muted-foreground">تصفّح الأذكار حسب التصنيف، وارجع إلى مصادرها. لا نعرض درجة حديث أو فضلًا إلا إذا أُضيف له توثيق.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-semibold hover:bg-muted"><BookHeart aria-hidden="true" size={17} /> الصفحة الرئيسية</Link>
            {isAdmin && <Link href="/admin/adhkar" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary/50 px-4 text-sm font-semibold text-primary hover:bg-muted"><ShieldCheck aria-hidden="true" size={17} /> إدارة المحتوى</Link>}
          </div>
        </header>}

        <section className="flex flex-col gap-4" aria-label="تصفية الأذكار">
          {!embedded && <div className="flex flex-wrap gap-2" role="group" aria-label="مجموعات المحتوى">
            {groupOptions.map(option => <button key={option.value} type="button" aria-pressed={group === option.value} className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition ${group === option.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground'}`} onClick={() => changeGroup(option.value)}>{option.label}</button>)}
          </div>}
          {group !== 'favorites' && <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">أقسام الأذكار <span className="font-normal text-muted-foreground">· {visibleCategories.length} قسمًا</span></h2>
              {categorySlug && <button type="button" onClick={() => setCategorySlug('')} className="min-h-9 rounded-full border border-border px-3 text-sm font-semibold text-primary hover:bg-muted">عرض كل الأقسام</button>}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {visibleCategories.map(category => {
                const active = categorySlug === category.slug
                return (
                  <button key={category.slug} type="button" aria-pressed={active} onClick={() => setCategorySlug(current => current === category.slug ? '' : category.slug)} className={`flex min-h-16 items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-right transition ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:border-primary/50 hover:bg-muted'}`}>
                    <span className="flex flex-col gap-0.5">
                      <span className="text-pretty text-sm font-semibold leading-snug">{category.label}</span>
                      <span className={`text-xs ${active ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>{category.itemCount ?? 0} ذكرًا</span>
                    </span>
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${active ? 'border-primary-foreground/40' : 'border-border text-primary'}`} aria-hidden="true"><BookHeart size={16} /></span>
                  </button>
                )
              })}
            </div>
          </div>}
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold">
              <input type="checkbox" checked={showDiacritics} onChange={event => setShowDiacritics(event.target.checked)} /> إظهار التشكيل
            </label>
            <button type="button" aria-expanded={showDisplaySettings} aria-controls="adhkar-display-settings" onClick={() => setShowDisplaySettings(open => !open)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold hover:bg-muted">
              <Settings aria-hidden="true" size={17} /> إعدادات العرض
            </button>
            <span className="text-sm text-muted-foreground" aria-live="polite">{data ? `${data.total} نتيجة` : ''}</span>
          </div>
          {showDisplaySettings && <div id="adhkar-display-settings" className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3" role="group" aria-label="حجم نص الذكر">
            <span className="text-sm font-semibold">حجم الخط</span>
            <button type="button" onClick={() => setTextSize(size => Math.max(0, size - 1))} disabled={textSize === 0} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-40" aria-label="تصغير الخط"><Minus aria-hidden="true" size={16} /> تصغير</button>
            <span className="min-w-14 text-center text-sm text-muted-foreground" aria-live="polite">{['صغير', 'متوسط', 'كبير'][textSize]}</span>
            <button type="button" onClick={() => setTextSize(size => Math.min(2, size + 1))} disabled={textSize === 2} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-40" aria-label="تكبير الخط"><Plus aria-hidden="true" size={16} /> تكبير</button>
          </div>}
        </section>

        {isLoading && <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground" role="status">جارٍ تحميل المحتوى…</p>}
        {error && <p className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive" role="alert">تعذر تحميل المحتوى. حاول تحديث الصفحة بعد قليل.</p>}
        {!isLoading && !error && items.length === 0 && (
          <section className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-card p-8 text-center md:p-12">
            <BookHeart aria-hidden="true" size={30} className="text-primary" />
            <h2 className="text-xl font-bold">لا توجد نصوص مطابقة</h2>
            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">جرّب تغيير التصنيف. بعض التصنيفات لا تتوفر لها نصوص موثقة بعد، ولن نملأها بتكرار أو نص غير منسوب.</p>
            {group === 'favorites' && !user && <p className="text-xs text-muted-foreground">مفضلتك محفوظة على هذا الجهاز فقط حتى تسجّل الدخول.</p>}
          </section>
        )}

        {items.length > 0 && (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="نتائج الأذكار">
            {visibleItems.map(item => <AdhkarItemCard key={item.id} item={item} categoryLabel={categoryLabels.get(item.categorySlug) ?? 'ذكر مأثور'} showDiacritics={showDiacritics} textSize={textSize} favorite={favoriteIds.includes(item.id)} onFavorite={() => void toggleFavorite(item.id)} onNotice={notify} />)}
          </section>
        )}

        {visibleCount < maxVisibleCount && <div className="flex justify-center">
          <button type="button" onClick={showMore} className="min-h-11 rounded-full border border-primary/50 px-5 text-sm font-semibold text-primary hover:bg-muted" aria-label="عرض المزيد من الأذكار">عرض المزيد</button>
        </div>}

        <footer className="flex flex-wrap items-start gap-3 border-t border-border pt-5 text-sm leading-relaxed text-muted-foreground">
          <ShieldCheck aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-primary" />
          <p className="max-w-4xl">المصدر ودرجة الحديث والفضل تظهر بحسب البيانات المتاحة لكل نص. الخانات غير المتوفرة لا تعني حكمًا على الحديث؛ تُترك بلا نسبة حتى تراجعها الإدارة.</p>
        </footer>
      </div>
      {notice && <div className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-full border border-border bg-card px-5 py-3 text-sm font-semibold shadow-lg" role="status">{notice}</div>}
    </Root>
  )
}
