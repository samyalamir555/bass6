'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { ArrowRight, BookOpen, Check, ExternalLink, Plus, Save, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { quranContentCategories } from '@/lib/quran/content'

type ContentItem = {
  id: string
  category: string
  language: string
  title: string
  body: string
  source: string
  sourceUrl: string | null
  status: 'draft' | 'reviewed' | 'published'
  surahNumber: number | null
  ayahNumber: number | null
  updatedAt: string
}

type ContentForm = Omit<ContentItem, 'id' | 'updatedAt'> & { id: string | null }

const initialForm: ContentForm = {
  id: null,
  category: 'quran_studies',
  language: 'ar',
  title: '',
  body: '',
  source: '',
  sourceUrl: '',
  status: 'draft',
  surahNumber: null,
  ayahNumber: null,
}

async function fetchItems(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('تعذر تحميل محتوى الإدارة.')
  return response.json() as Promise<{ items: ContentItem[] }>
}

export default function QuranAdminPanel({ adminEmail }: { adminEmail: string }) {
  const { data, error, isLoading, mutate } = useSWR('/api/quran/admin/content', fetchItems)
  const [form, setForm] = useState<ContentForm>(initialForm)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const saveContent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    setErrorMessage('')
    try {
      const response = await fetch('/api/quran/admin/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'تعذر حفظ المحتوى.')
      await mutate()
      setForm(initialForm)
      setMessage(form.status === 'published' ? 'تم حفظ المحتوى ونشره مع مصدره.' : 'تم حفظ المحتوى للمراجعة.')
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'تعذر حفظ المحتوى.')
    } finally {
      setSaving(false)
    }
  }

  const editItem = (item: ContentItem) => {
    setForm({
      id: item.id,
      category: item.category,
      language: item.language,
      title: item.title,
      body: item.body,
      source: item.source,
      sourceUrl: item.sourceUrl ?? '',
      status: item.status,
      surahNumber: item.surahNumber,
      ayahNumber: item.ayahNumber,
    })
    setMessage('')
    setErrorMessage('')
    document.getElementById('quran-admin-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const removeItem = async (id: string) => {
    if (!window.confirm('هل تريد حذف هذا المحتوى نهائياً؟')) return
    setErrorMessage('')
    try {
      const response = await fetch('/api/quran/admin/content', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'تعذر حذف المحتوى.')
      await mutate()
      if (form.id === id) setForm(initialForm)
      setMessage('تم حذف المحتوى.')
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'تعذر حذف المحتوى.')
    }
  }

  return (
    <main dir="rtl" className="min-h-dvh bg-background px-4 py-8 text-foreground md:px-8 md:py-12">
      <div className="mx-auto flex max-w-6xl flex-col gap-7">
        <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">بصيرة · إدارة المحتوى</p>
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">مكتبة القرآن الموثّقة</h1>
            <p className="max-w-2xl text-sm text-muted-foreground">أضف مواد علمية بمراجعها، وراجعها قبل النشر. لا يُعرض للزوار إلا المحتوى المنشور مع رابط مصدر HTTPS.</p>
            <p className="text-xs text-muted-foreground">مسجّل الدخول: {adminEmail}</p>
          </div>
          <Link href="/quran" className="inline-flex min-h-10 w-fit items-center gap-2 rounded-full border border-border px-4 text-sm font-semibold hover:bg-muted">
            <ArrowRight aria-hidden="true" /> العودة إلى المصحف
          </Link>
        </header>

        <section id="quran-admin-editor" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.85fr)]">
          <Card className="rounded-3xl border border-border bg-card shadow-lg">
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-2 text-lg font-bold">
                {form.id ? <Save aria-hidden="true" /> : <Plus aria-hidden="true" />}
                {form.id ? 'تعديل مادة' : 'إضافة مادة جديدة'}
              </CardTitle>
              <CardDescription>المصدر والرابط إلزاميان قبل نشر المادة للعامة.</CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={saveContent} className="grid gap-4 md:grid-cols-2">
                <label className="grid gap-2 text-sm font-semibold">
                  التصنيف
                  <select value={form.category} onChange={event => setForm(current => ({ ...current, category: event.target.value }))} className="min-h-11 rounded-xl border border-border bg-background px-3 text-foreground">
                    {quranContentCategories.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  اللغة
                  <select value={form.language} onChange={event => setForm(current => ({ ...current, language: event.target.value }))} className="min-h-11 rounded-xl border border-border bg-background px-3 text-foreground">
                    <option value="ar">العربية</option>
                    <option value="en">English</option>
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-semibold md:col-span-2">
                  العنوان
                  <input required maxLength={160} value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} className="min-h-11 rounded-xl border border-border bg-background px-3 text-foreground" />
                </label>
                <label className="grid gap-2 text-sm font-semibold md:col-span-2">
                  المحتوى
                  <textarea required rows={7} maxLength={12000} value={form.body} onChange={event => setForm(current => ({ ...current, body: event.target.value }))} className="min-h-36 resize-y rounded-xl border border-border bg-background px-3 py-2 text-foreground" />
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  اسم المصدر
                  <input required maxLength={240} value={form.source} onChange={event => setForm(current => ({ ...current, source: event.target.value }))} className="min-h-11 rounded-xl border border-border bg-background px-3 text-foreground" />
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  رابط المصدر
                  <input type="url" required={form.status === 'published'} maxLength={1000} value={form.sourceUrl ?? ''} onChange={event => setForm(current => ({ ...current, sourceUrl: event.target.value }))} placeholder="https://…" className="min-h-11 rounded-xl border border-border bg-background px-3 text-left text-foreground" dir="ltr" />
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  رقم السورة (اختياري)
                  <input type="number" min={1} max={114} value={form.surahNumber ?? ''} onChange={event => setForm(current => ({ ...current, surahNumber: event.target.value ? Number(event.target.value) : null }))} className="min-h-11 rounded-xl border border-border bg-background px-3 text-foreground" />
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  رقم الآية (اختياري)
                  <input type="number" min={1} max={286} value={form.ayahNumber ?? ''} onChange={event => setForm(current => ({ ...current, ayahNumber: event.target.value ? Number(event.target.value) : null }))} className="min-h-11 rounded-xl border border-border bg-background px-3 text-foreground" />
                </label>
                <label className="grid gap-2 text-sm font-semibold md:col-span-2">
                  حالة النشر
                  <select value={form.status} onChange={event => setForm(current => ({ ...current, status: event.target.value as ContentForm['status'] }))} className="min-h-11 rounded-xl border border-border bg-background px-3 text-foreground">
                    <option value="draft">مسودة</option>
                    <option value="reviewed">تمت المراجعة</option>
                    <option value="published">منشور</option>
                  </select>
                </label>
                {errorMessage && <p role="alert" className="md:col-span-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{errorMessage}</p>}
                {message && <p role="status" className="md:col-span-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-sm">{message}</p>}
                <div className="flex flex-wrap gap-2 md:col-span-2">
                  <Button type="submit" size="lg" disabled={saving}>
                    {saving ? 'جارٍ الحفظ…' : form.id ? 'حفظ التعديلات' : 'حفظ المادة'}
                    <Check data-icon="inline-start" aria-hidden="true" />
                  </Button>
                  {form.id && <Button type="button" variant="outline" size="lg" onClick={() => { setForm(initialForm); setMessage(''); setErrorMessage('') }}>
                    <X data-icon="inline-start" aria-hidden="true" /> إلغاء التعديل
                  </Button>}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border bg-card shadow-lg">
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-2 text-lg font-bold"><BookOpen aria-hidden="true" /> المواد المحفوظة</CardTitle>
              <CardDescription>المسودات والمراجعات لا تظهر للزوار.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 pt-5">
              {isLoading && <p className="text-sm text-muted-foreground">جارٍ تحميل المواد…</p>}
              {error && <p role="alert" className="text-sm text-destructive">تعذر تحميل قائمة المواد. حدّث الصفحة للمحاولة مجدداً.</p>}
              {!isLoading && !error && !data?.items.length && <p className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">لا توجد مواد بعد. أضف أول مادة موثقة من النموذج.</p>}
              {data?.items.map(item => (
                <article key={item.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-background/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-bold">{item.title}</h2>
                    <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">{item.status === 'published' ? 'منشور' : item.status === 'reviewed' ? 'تمت المراجعة' : 'مسودة'}</span>
                  </div>
                  <p className="line-clamp-4 whitespace-pre-wrap text-sm text-muted-foreground">{item.body}</p>
                  <p className="text-xs">المصدر: {item.source}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => editItem(item)}>تعديل</Button>
                    {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline">فتح المصدر <ExternalLink aria-hidden="true" /></a>}
                    <Button type="button" variant="ghost" size="sm" onClick={() => void removeItem(item.id)} aria-label={`حذف ${item.title}`}>
                      <Trash2 data-icon="inline-start" aria-hidden="true" /> حذف
                    </Button>
                  </div>
                </article>
              ))}
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  )
}
