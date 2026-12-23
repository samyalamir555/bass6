'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { ArrowRight, Check, ExternalLink, Plus, Save, Trash2, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { AdhkarCategory, AdhkarItem } from '@/lib/adhkar/types'

type AdminData = { categories: AdhkarCategory[]; items: AdhkarItem[] }
type AdminForm = Omit<AdhkarItem, 'id' | 'plainText' | 'createdAt' | 'updatedAt'> & { id: string | null }

const emptyForm: AdminForm = {
  id: null,
  categorySlug: '',
  itemType: 'dhikr',
  title: '',
  arabicText: '',
  repeatCount: null,
  source: '',
  sourceUrl: '',
  hadithGrade: '',
  explanation: '',
  virtue: '',
  audioUrl: '',
  status: 'draft',
  sortOrder: 0,
}

async function fetchAdminData(url: string) {
  const response = await fetch(url)
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error || 'تعذر تحميل بيانات الإدارة.')
  return payload as AdminData
}

function statusLabel(status: AdhkarItem['status']) {
  if (status === 'published') return 'منشور'
  if (status === 'reviewed') return 'تمت المراجعة'
  return 'مسودة'
}

export default function AdhkarAdminPanel({ adminEmail }: { adminEmail: string }) {
  const { data, error, isLoading, mutate } = useSWR('/api/adhkar/admin', fetchAdminData)
  const [form, setForm] = useState<AdminForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const saveItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    setErrorMessage('')
    try {
      const response = await fetch('/api/adhkar/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, categorySlug: form.categorySlug || data?.categories[0]?.slug || null }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'تعذر حفظ العنصر.')
      await mutate()
      setForm(emptyForm)
      setMessage(form.status === 'published' ? 'حُفظ العنصر ونُشر مع مرجعه.' : 'حُفظ العنصر للمراجعة.')
    } catch (saveError) {
      setErrorMessage(saveError instanceof Error ? saveError.message : 'تعذر حفظ العنصر.')
    } finally {
      setSaving(false)
    }
  }

  const editItem = (item: AdhkarItem) => {
    setForm({
      id: item.id,
      categorySlug: item.categorySlug,
      itemType: item.itemType,
      title: item.title,
      arabicText: item.arabicText,
      repeatCount: item.repeatCount,
      source: item.source,
      sourceUrl: item.sourceUrl ?? '',
      hadithGrade: item.hadithGrade ?? '',
      explanation: item.explanation ?? '',
      virtue: item.virtue ?? '',
      audioUrl: item.audioUrl ?? '',
      status: item.status,
      sortOrder: item.sortOrder,
    })
    setMessage('')
    setErrorMessage('')
    document.getElementById('adhkar-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const deleteItem = async (id: string) => {
    if (!window.confirm('حذف هذا النص نهائيًا؟')) return
    setErrorMessage('')
    try {
      const response = await fetch('/api/adhkar/admin', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'تعذر حذف العنصر.')
      await mutate()
      if (form.id === id) setForm(emptyForm)
      setMessage('حُذف العنصر.')
    } catch (deleteError) {
      setErrorMessage(deleteError instanceof Error ? deleteError.message : 'تعذر حذف العنصر.')
    }
  }

  const categoryLabel = new Map((data?.categories ?? []).map(category => [category.slug, category.label]))

  return (
    <main dir="rtl" className="min-h-dvh bg-background px-4 py-8 text-foreground md:px-8 md:py-12">
      <div className="mx-auto flex max-w-7xl flex-col gap-7">
        <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <p className="text-xs font-bold tracking-[0.16em] text-primary">بصيرة · إدارة المحتوى الموثق</p>
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">مكتبة الأذكار والأدعية</h1>
            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">أضف النصوص مع مراجعها، راجع الدرجة والفضل قبل تدوينهما، ثم انشر. لا تُعرض المسودات للعامة.</p>
            <p className="text-xs text-muted-foreground">المسؤول: {adminEmail}</p>
          </div>
          <Link href="/adhkar" className="inline-flex min-h-10 w-fit items-center gap-2 rounded-full border border-border px-4 text-sm font-semibold hover:bg-muted"><ArrowRight aria-hidden="true" /> معاينة المكتبة</Link>
        </header>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.9fr)]">
          <Card id="adhkar-editor" className="rounded-3xl border-border bg-card">
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-2 text-lg">{form.id ? <Save aria-hidden="true" /> : <Plus aria-hidden="true" />}{form.id ? 'تعديل نص' : 'إضافة نص جديد'}</CardTitle>
              <CardDescription>المصدر ورابط HTTPS مطلوبان قبل النشر. الدرجة والفضل حقول اختيارية ولا تُستنتج تلقائيًا.</CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={saveItem} className="flex flex-col gap-5">
                <FieldGroup className="grid gap-4 md:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="adhkar-category">التصنيف</FieldLabel>
                    <select id="adhkar-category" required value={form.categorySlug || data?.categories[0]?.slug || ''} onChange={event => setForm(current => ({ ...current, categorySlug: event.target.value }))} className="min-h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground">
                      {(data?.categories ?? []).map(category => <option key={category.slug} value={category.slug}>{category.groupLabel} · {category.label}</option>)}
                    </select>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="adhkar-type">نوع المحتوى</FieldLabel>
                    <select id="adhkar-type" value={form.itemType} onChange={event => setForm(current => ({ ...current, itemType: event.target.value as AdminForm['itemType'] }))} className="min-h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground">
                      <option value="dhikr">ذكر</option><option value="dua">دعاء</option>
                    </select>
                  </Field>
                  <Field className="md:col-span-2">
                    <FieldLabel htmlFor="adhkar-title">اسم الذكر أو الدعاء</FieldLabel>
                    <Input id="adhkar-title" required maxLength={160} value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} />
                  </Field>
                  <Field className="md:col-span-2">
                    <FieldLabel htmlFor="adhkar-text">النص العربي بالتشكيل</FieldLabel>
                    <Textarea id="adhkar-text" required rows={6} maxLength={20000} value={form.arabicText} onChange={event => setForm(current => ({ ...current, arabicText: event.target.value }))} className="min-h-36 leading-loose" />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="adhkar-repeat">عدد التكرار الثابت</FieldLabel>
                    <Input id="adhkar-repeat" type="number" min={1} max={1000} value={form.repeatCount ?? ''} onChange={event => setForm(current => ({ ...current, repeatCount: event.target.value ? Number(event.target.value) : null }))} />
                    <FieldDescription>اتركه فارغًا إن لم يثبت عدد محدد.</FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="adhkar-grade">درجة الحديث عند وجودها</FieldLabel>
                    <Input id="adhkar-grade" maxLength={160} value={form.hadithGrade ?? ''} onChange={event => setForm(current => ({ ...current, hadithGrade: event.target.value }))} placeholder="مثال: صحيح — مع اسم المحقق" />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="adhkar-source">اسم المصدر والموضع</FieldLabel>
                    <Input id="adhkar-source" required maxLength={240} value={form.source} onChange={event => setForm(current => ({ ...current, source: event.target.value }))} placeholder="الكتاب ورقم الحديث أو السورة والآية" />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="adhkar-source-url">رابط المرجع HTTPS</FieldLabel>
                    <Input id="adhkar-source-url" type="url" required={form.status === 'published'} maxLength={1000} value={form.sourceUrl ?? ''} onChange={event => setForm(current => ({ ...current, sourceUrl: event.target.value }))} dir="ltr" placeholder="https://" />
                  </Field>
                  <Field className="md:col-span-2">
                    <FieldLabel htmlFor="adhkar-meaning">شرح مبسط للمعنى</FieldLabel>
                    <Textarea id="adhkar-meaning" rows={3} maxLength={4000} value={form.explanation ?? ''} onChange={event => setForm(current => ({ ...current, explanation: event.target.value }))} />
                  </Field>
                  <Field className="md:col-span-2">
                    <FieldLabel htmlFor="adhkar-virtue">الفضل الموثق</FieldLabel>
                    <Textarea id="adhkar-virtue" rows={3} maxLength={4000} value={form.virtue ?? ''} onChange={event => setForm(current => ({ ...current, virtue: event.target.value }))} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="adhkar-audio">رابط تسجيل صوتي موثوق</FieldLabel>
                    <Input id="adhkar-audio" type="url" maxLength={1000} value={form.audioUrl ?? ''} onChange={event => setForm(current => ({ ...current, audioUrl: event.target.value }))} dir="ltr" placeholder="https://" />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="adhkar-status">حالة المحتوى</FieldLabel>
                    <select id="adhkar-status" value={form.status} onChange={event => setForm(current => ({ ...current, status: event.target.value as AdminForm['status'] }))} className="min-h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground">
                      <option value="draft">مسودة</option><option value="reviewed">تمت المراجعة</option><option value="published">منشور</option>
                    </select>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="adhkar-order">ترتيب العرض</FieldLabel>
                    <Input id="adhkar-order" type="number" min={0} max={100000} value={form.sortOrder} onChange={event => setForm(current => ({ ...current, sortOrder: Number(event.target.value) }))} />
                  </Field>
                </FieldGroup>
                {errorMessage && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{errorMessage}</p>}
                {message && <p role="status" className="rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-sm">{message}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="lg" disabled={saving || !data?.categories.length}>{saving ? 'جارٍ الحفظ…' : form.id ? 'حفظ التعديلات' : 'حفظ العنصر'}<Check data-icon="inline-start" aria-hidden="true" /></Button>
                  {form.id && <Button type="button" variant="outline" size="lg" onClick={() => { setForm(emptyForm); setMessage(''); setErrorMessage('') }}><X data-icon="inline-start" aria-hidden="true" /> إلغاء التعديل</Button>}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-border bg-card">
            <CardHeader className="border-b border-border">
              <CardTitle className="text-lg">المحتوى المحفوظ</CardTitle>
              <CardDescription>المسودات والمراجعات لا تظهر للعامة. {data?.items.length ?? 0} عنصر في هذه القائمة.</CardDescription>
            </CardHeader>
            <CardContent className="flex max-h-[80vh] flex-col gap-3 overflow-y-auto pt-5">
              {isLoading && <p className="text-sm text-muted-foreground" role="status">جارٍ تحميل العناصر…</p>}
              {error && <p className="text-sm text-destructive" role="alert">تعذر تحميل القائمة. حدّث الصفحة لإعادة المحاولة.</p>}
              {!isLoading && !error && !data?.items.length && <p className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">لا توجد عناصر محفوظة بعد.</p>}
              {data?.items.map(item => (
                <article key={item.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-background/60 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1"><h2 className="font-bold">{item.title}</h2><p className="text-xs text-muted-foreground">{categoryLabel.get(item.categorySlug) ?? item.categorySlug}</p></div>
                    <Badge variant={item.status === 'published' ? 'default' : item.status === 'reviewed' ? 'secondary' : 'outline'}>{statusLabel(item.status)}</Badge>
                  </div>
                  <p className="line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{item.arabicText}</p>
                  <p className="text-xs">{item.source}{item.hadithGrade ? ` · ${item.hadithGrade}` : ''}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => editItem(item)}>تعديل</Button>
                    {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline">فتح المرجع <ExternalLink aria-hidden="true" size={14} /></a>}
                    <Button type="button" variant="ghost" size="sm" onClick={() => void deleteItem(item.id)} aria-label={`حذف ${item.title}`}><Trash2 data-icon="inline-start" aria-hidden="true" /> حذف</Button>
                  </div>
                </article>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  )
}
