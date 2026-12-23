'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { BookOpen, Download, Search } from 'lucide-react'
import { useSession } from '@/lib/auth-client'

type Surah = { number: number; name: string; numberOfAyahs: number }
type Reflection = { id: string; surahNumber: number; ayahNumber: number | null; title: string; body: string; createdAt: string; updatedAt: string }
const fetcher = async (url: string) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error('تعذر تحميل البيانات. يرجى المحاولة مرة أخرى.')
  return response.json()
}
const normalize = (text: string) => text.normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').toLowerCase().trim()

export default function ReflectionNotebook() {
  const { data: session, isPending } = useSession()
  const user = session?.user
  const { data: surahs, error: surahsError } = useSWR<Surah[]>('/api/quran/surahs', fetcher)
  const { data: account, error, mutate } = useSWR<{ reflections: Reflection[] }>(user ? '/api/quran/account' : null, fetcher)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [surah, setSurah] = useState(1)
  const [ayah, setAyah] = useState('1')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const reflections = account?.reflections ?? []
  const filtered = reflections.filter(item => (filter === 'all' || item.surahNumber === Number(filter)) && normalize(`${item.title} ${item.body} ${surahs?.find(s => s.number === item.surahNumber)?.name ?? ''}`).includes(normalize(query)))
  const reset = () => { setEditingId(null); setTitle(''); setBody('') }
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const number = Number(ayah)
    const max = surahs?.find(item => item.number === surah)?.numberOfAyahs
    if (!max || !Number.isInteger(number) || number < 1 || number > max) { setMessage('اختر رقم آية صحيحًا للسورة.'); return }
    setSaving(true)
    setMessage('')
    try {
      const response = await fetch('/api/quran/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'reflection', id: editingId ?? undefined, surahNumber: surah, ayahNumber: number, title, body }) })
      if (!response.ok) throw new Error('تعذر حفظ الوقفة. حاول مرة أخرى.')
      await mutate()
      reset()
      setMessage('حُفظت وقفتك التدبرية.')
    } catch (err) { setMessage(err instanceof Error ? err.message : 'تعذر حفظ الوقفة.') } finally { setSaving(false) }
  }
  const remove = async (id: string) => {
    setMessage('')
    try {
      const response = await fetch('/api/quran/account', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'reflection', id }) })
      if (!response.ok) throw new Error('تعذر حذف الوقفة. حاول مرة أخرى.')
      await mutate()
      if (editingId === id) reset()
      setMessage('حُذفت الوقفة.')
    } catch (err) { setMessage(err instanceof Error ? err.message : 'تعذر حذف الوقفة.') }
  }
  const exportNotes = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(reflections, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'basseera-reflections.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  return <main className="quran-platform profile-page" dir="rtl" lang="ar">
    <header className="quran-topbar"><a className="quran-brand" href="/"><span className="quran-brand-mark">ب</span><span>بصيرة</span></a><a className="quran-login-link" href="/quran"><BookOpen size={16} />القرآن الكريم</a></header>
    <div className="quran-page-content">
      <section className="quran-reflections-section" id="quran-reflections">
        <div className="quran-section-heading"><span className="quran-heading-icon"><BookOpen size={20} /></span><div><p>الملف الشخصي{user ? ` · ${user.name}` : ''}</p><h1>دفتر التدبر</h1><p>مساحة شخصية للتأملات والملاحظات القرآنية</p></div></div>
        <p className="quran-source-note">ملاحظاتك خاصة بك، وهي تأملات شخصية وليست تفسيرًا شرعيًا معتمدًا.</p>
        {isPending ? <p>جارٍ تحميل الحساب…</p> : !user ? <p className="quran-muted-copy">سجّل الدخول لحفظ ملاحظاتك والرجوع إليها. <a className="quran-secondary-button" href="/sign-in?next=%2Fprofile">تسجيل الدخول</a></p> : <>
          {error && <p role="alert">تعذر تحميل ملاحظاتك. يرجى المحاولة مرة أخرى.</p>}
          {surahsError && <p role="alert">تعذر تحميل قائمة السور. يرجى المحاولة مرة أخرى.</p>}
          {message && <p role="status">{message}</p>}
          <div className="quran-reflections-layout">
            <form className="quran-reflection-form" onSubmit={save}>
              <label><span>عنوان الوقفة</span><input value={title} maxLength={120} onChange={event => setTitle(event.target.value)} required placeholder="ما الذي لفت انتباهك؟" /></label>
              <label><span>السورة</span><select value={surah} onChange={event => { setSurah(Number(event.target.value)); setAyah('1') }} required>{surahs?.map(item => <option value={item.number} key={item.number}>{item.name}</option>)}</select></label>
              <label><span>رقم الآية</span><input type="number" min="1" max={surahs?.find(item => item.number === surah)?.numberOfAyahs ?? 286} value={ayah} onChange={event => setAyah(event.target.value)} required /></label>
              <label><span>تأملاتك</span><textarea value={body} maxLength={5000} rows={5} onChange={event => setBody(event.target.value)} required placeholder="اكتب الفائدة أو السؤال الذي تريد الرجوع إليه…" /></label>
              <div className="quran-reflection-actions"><button className="quran-primary-button" type="submit" disabled={saving || !surahs}>{saving ? 'جارٍ الحفظ…' : editingId ? 'تحديث الوقفة' : 'حفظ الوقفة'}</button>{editingId && <button className="quran-secondary-button" type="button" onClick={reset}>إلغاء التعديل</button>}</div>
            </form>
            <div className="quran-reflection-list" aria-label="التدبرات المحفوظة">
              <label className="quran-search-field"><Search size={18} aria-hidden="true" /><span className="sr-only">البحث في التدبرات</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="ابحث في تدبراتك" /></label>
              <label><span>تصفية حسب السورة</span><select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">كل السور</option>{surahs?.map(item => <option value={item.number} key={item.number}>{item.name}</option>)}</select></label>
              <button className="quran-secondary-button" type="button" disabled={!reflections.length} onClick={exportNotes}><Download size={15} />تصدير التدبرات</button>
              {filtered.map(item => <article className="quran-reflection-entry" key={item.id}>
                <a className="quran-reflection-reference" href={`/quran?surah=${item.surahNumber}&ayah=${item.ayahNumber ?? 1}`}>{surahs?.find(s => s.number === item.surahNumber)?.name ?? `سورة ${item.surahNumber}`}{item.ayahNumber ? ` · ${item.ayahNumber}` : ''} · فتح الآية</a>
                <h3>{item.title}</h3><p>{item.body}</p>
                <div className="quran-reflection-actions"><button type="button" onClick={() => { setEditingId(item.id); setTitle(item.title); setBody(item.body); setSurah(item.surahNumber); setAyah(String(item.ayahNumber ?? 1)) }}>تعديل</button><button type="button" onClick={() => void remove(item.id)}>حذف</button></div>
              </article>)}
              {account && !reflections.length && <p className="quran-muted-copy">لم تحفظ وقفات بعد. ابدأ بتدوين أول فائدة.</p>}
              {reflections.length > 0 && !filtered.length && <p className="quran-muted-copy">لا توجد ملاحظات مطابقة للبحث.</p>}
            </div>
          </div>
        </>}
      </section>
    </div>
  </main>
}
