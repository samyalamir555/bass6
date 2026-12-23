'use client'

import { useState } from 'react'
import { Bookmark, Check, Copy, ExternalLink, Share2 } from 'lucide-react'
import type { AdhkarItem } from '@/lib/adhkar/types'
import { normalizeAdhkarSearch, stripAdhkarDiacritics } from '@/lib/adhkar/search'

export default function AdhkarItemCard({
  item,
  categoryLabel,
  showDiacritics,
  textSize,
  favorite,
  onFavorite,
  onNotice,
}: {
  item: AdhkarItem
  categoryLabel: string
  showDiacritics: boolean
  textSize: number
  favorite: boolean
  onFavorite: () => void
  onNotice: (message: string) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const text = showDiacritics ? item.arabicText : stripAdhkarDiacritics(item.arabicText)
  const canCollapse = text.length > 260
  const normalizedTitle = normalizeAdhkarSearch(item.title)
  const normalizedText = normalizeAdhkarSearch(item.arabicText)
  const showTitle = normalizedTitle !== '' && !normalizedText.startsWith(normalizedTitle)

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(item.arabicText)
      onNotice('نُسخ النص إلى الحافظة')
    } catch {
      onNotice('تعذر النسخ من هذا المتصفح')
    }
  }

  const shareItem = async () => {
    const shareData = { title: item.title, text: item.arabicText, url: window.location.href }
    try {
      if (navigator.share) await navigator.share(shareData)
      else {
        await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`)
        onNotice('نُسخ النص والرابط للمشاركة')
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      onNotice('تعذرت المشاركة من هذا المتصفح')
    }
  }

  return (
    <article
      id={`adhkar-item-${item.id}`}
      tabIndex={-1}
      dir="rtl"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-sm transition md:p-5"
      aria-label={item.title}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="w-fit rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">{categoryLabel}</span>
          {showTitle && <h2 className="text-base font-bold leading-relaxed text-foreground">{item.title}</h2>}
        </div>
      </header>

      <p id={`adhkar-text-${item.id}`} className={`whitespace-pre-line text-pretty leading-relaxed text-foreground ${textSize === 0 ? 'text-sm md:text-base' : textSize === 2 ? 'text-xl md:text-2xl' : 'text-base md:text-lg'} ${canCollapse && !expanded ? 'line-clamp-5' : ''}`} lang="ar">
        {text}
      </p>
      {canCollapse && <button type="button" className="w-fit text-sm font-semibold text-primary underline-offset-4 hover:underline" aria-expanded={expanded} aria-controls={`adhkar-text-${item.id}`} onClick={() => setExpanded(value => !value)}>
        {expanded ? 'عرض أقل' : 'عرض النص كاملًا'}
      </button>}

      {(item.hadithGrade || item.repeatCount !== null || item.sourceUrl) && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          {item.hadithGrade && <span className="rounded-full bg-muted px-3 py-1">درجة الحديث: {item.hadithGrade}</span>}
          {item.repeatCount !== null && <span className="rounded-full bg-muted px-3 py-1">التكرار الثابت: {item.repeatCount} {item.repeatCount === 1 ? 'مرة' : 'مرات'}</span>}
          {item.sourceUrl && <a className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline" href={item.sourceUrl} target="_blank" rel="noopener noreferrer">المرجع <ExternalLink aria-hidden="true" size={14} /></a>}
        </div>
      )}

      {(item.explanation || item.virtue) && (
        <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-2">
          {item.explanation && <p className="text-sm leading-relaxed text-muted-foreground"><strong className="text-foreground">المعنى:</strong> {item.explanation}</p>}
          {item.virtue && <p className="text-sm leading-relaxed text-muted-foreground"><strong className="text-foreground">الفضل:</strong> {item.virtue}</p>}
        </div>
      )}

      {item.audioUrl && <audio className="w-full" controls preload="none" src={item.audioUrl} aria-label={`تشغيل ${item.title}`} />}

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-3 text-sm font-semibold hover:bg-muted" onClick={() => void copyText()} aria-label={`نسخ ${item.title}`}>
            <Copy aria-hidden="true" size={16} /> نسخ
          </button>
          <button type="button" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-3 text-sm font-semibold hover:bg-muted" onClick={() => void shareItem()} aria-label={`مشاركة ${item.title}`}>
            <Share2 aria-hidden="true" size={16} /> مشاركة
          </button>
          <button type="button" className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-sm font-semibold hover:bg-muted ${favorite ? 'border-primary text-primary' : 'border-border'}`} onClick={onFavorite} aria-pressed={favorite} aria-label={`${favorite ? 'إزالة من' : 'إضافة إلى'} المفضلة: ${item.title}`}>
            {favorite ? <Check aria-hidden="true" size={16} /> : <Bookmark aria-hidden="true" size={16} />} {favorite ? 'في المفضلة' : 'إضافة للمفضلة'}
          </button>
        </div>
      </footer>
    </article>
  )
}
