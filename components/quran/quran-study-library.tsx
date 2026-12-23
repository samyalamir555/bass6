'use client'

import { useState } from 'react'
import { BookOpen, Check, Play, RotateCcw, Sparkles } from 'lucide-react'
import { tajweedLessons } from '@/lib/quran/tajweed-lessons'

export default function QuranStudyLibrary({ section, onOpenReference, onPlayReference, userId, favorites, onProgressChange }: { section: 'tajweed' | 'virtues'; onOpenReference: (surah: number, ayah: number) => void; onPlayReference: (surah: number, ayah: number) => void; userId?: string; favorites: { itemType: string; itemKey: string }[]; onProgressChange: (type: string, key: string, remove: boolean) => Promise<boolean> }) {
  const [activeLesson, setActiveLesson] = useState(0)
  const [levelFilter, setLevelFilter] = useState('الكل')
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null)
  const [guestCompleted, setGuestCompleted] = useState<string[]>([])
  const [guestSaved, setGuestSaved] = useState<string[]>([])
  const completed = userId ? favorites.filter(item => item.itemType === 'tajweed-completed').map(item => item.itemKey) : guestCompleted
  const saved = userId ? favorites.filter(item => item.itemType === 'tajweed-saved').map(item => item.itemKey) : guestSaved
  const toggleLesson = async (type: 'tajweed-completed' | 'tajweed-saved', key: string) => {
    const list = type === 'tajweed-completed' ? completed : saved
    const remove = list.includes(key)
    if (userId) { await onProgressChange(type, key, remove); return }
    const update = (items: string[]) => remove ? items.filter(item => item !== key) : [...items, key]
    if (type === 'tajweed-completed') setGuestCompleted(update)
    else setGuestSaved(update)
  }
  const lesson = tajweedLessons[activeLesson]
  const question = lesson

  const answerQuestion = (answer: number) => {
    if (selectedAnswer !== null) return
    setSelectedAnswer(answer)
  }

  const chooseLesson = (index: number) => {
    setActiveLesson(index)
    setSelectedAnswer(null)
  }

  const nextLesson = () => { setLevelFilter('الكل'); chooseLesson(activeLesson + 1) }

  return <>
    <section className="quran-study-grid" aria-label="تعلم التجويد وفضائل القرآن">
      {section === 'tajweed' && <article className="quran-learning-card quran-tajweed-card">
        <div className="quran-section-heading is-compact">
          <span className="quran-heading-icon"><BookOpen aria-hidden="true" /></span>
          <div><h2>تعلم التجويد</h2><p>دروس متدرجة ومراجعة تفاعلية مختصرة</p></div>
        </div>
        <p className="quran-source-note">التقدم: {tajweedLessons.filter(item => completed.includes(item.title)).length} من {tajweedLessons.length} درسًا{userId ? ' · محفوظ في حسابك' : ' · مؤقت خلال الزيارة'}</p>
        <div className="quran-progress-track" role="progressbar" aria-label="التقدم في دروس التجويد" aria-valuemin={0} aria-valuemax={tajweedLessons.length} aria-valuenow={tajweedLessons.filter(item => completed.includes(item.title)).length}><span style={{ width: `${tajweedLessons.filter(item => completed.includes(item.title)).length / tajweedLessons.length * 100}%` }} /></div>
        <div className="quran-inline-actions">
          <button type="button" onClick={() => { const next = tajweedLessons.findIndex(item => !completed.includes(item.title)); if (next !== -1) { setLevelFilter('الكل'); chooseLesson(next) } }} disabled={tajweedLessons.every(item => completed.includes(item.title))}>متابعة أول درس غير مكتمل</button>
        </div>
        <label className="quran-collection-filter"><span>تصفية الدروس حسب المستوى</span><select value={levelFilter} onChange={event => setLevelFilter(event.target.value)}><option value="الكل">جميع المستويات</option><option value="المبتدئ">المبتدئ</option><option value="المتوسط">المتوسط</option><option value="المتقدم">المتقدم</option></select></label>
        <div className="quran-lesson-tabs" role="group" aria-label="دروس التجويد">
          {tajweedLessons.map((item, index) => (levelFilter === 'الكل' || levelFilter === item.level) && (
            <button key={item.title} type="button" aria-pressed={activeLesson === index} onClick={() => chooseLesson(index)}>
              <span>{item.title}</span><small>{item.level}{saved.includes(item.title) ? ' · محفوظ' : ''}{completed.includes(item.title) ? ' · مكتمل' : ''}</small>
            </button>
          ))}
        </div>
        <div className="quran-lesson-detail" aria-live="polite">
          <span className="quran-small-label"><Sparkles aria-hidden="true" />{lesson.level}</span>
          <h3>{lesson.title}</h3>
          <p>{lesson.summary}</p>
          <p>{lesson.detail}</p>
          <div className="quran-lesson-example">
            <strong>مثال قرآني</strong>
            <p>{lesson.example.label}</p>
            <div className="quran-inline-actions">
              <button type="button" onClick={() => onOpenReference(lesson.example.surah, lesson.example.ayah)}><BookOpen size={15} aria-hidden="true" />فتح الآية في المصحف</button>
              <button type="button" onClick={() => onPlayReference(lesson.example.surah, lesson.example.ayah)}><Play size={15} aria-hidden="true" />الاستماع للآية</button>
            </div>
          </div>
          <small>التسجيل تلاوة للآية بالقارئ المختار، وليس شرحًا صوتيًا. لضبط الأداء العملي، يُنصح بالتلقي على معلم متقن.</small>
          <div className="quran-inline-actions"><button type="button" aria-pressed={saved.includes(lesson.title)} onClick={() => void toggleLesson('tajweed-saved', lesson.title)}>{saved.includes(lesson.title) ? 'إزالة من الدروس المحفوظة' : 'حفظ الدرس'}</button><button type="button" aria-pressed={completed.includes(lesson.title)} onClick={() => void toggleLesson('tajweed-completed', lesson.title)}>{completed.includes(lesson.title) ? 'إلغاء الإكمال' : 'تحديد الدرس مكتملًا'}</button><button type="button" onClick={() => setSelectedAnswer(null)}>إعادة الاختبار</button></div>
        </div>
        <div className="quran-quiz" aria-labelledby="quran-quiz-title">
          <div className="quran-quiz-heading"><strong id="quran-quiz-title">اختبر فهمك</strong><span>الدرس {activeLesson + 1} / {tajweedLessons.length}</span></div>
          <p>{question.question}</p>
          <div className="quran-quiz-options">
            {question.options.map((option, index) => (
              <button key={option} type="button" onClick={() => answerQuestion(index)} disabled={selectedAnswer !== null} aria-pressed={selectedAnswer === index} className={selectedAnswer === index ? (index === question.answer ? 'is-correct' : 'is-incorrect') : ''}>
                {option}
              </button>
            ))}
          </div>
          {selectedAnswer !== null && <p className={selectedAnswer === question.answer ? 'quran-quiz-feedback is-correct' : 'quran-quiz-feedback is-incorrect'} role="status">
            {selectedAnswer === question.answer ? 'إجابة صحيحة' : selectedAnswer === -1 ? `الإجابة: ${question.options[question.answer]}` : `الإجابة الصحيحة: ${question.options[question.answer]}`}
          </p>}
          <button className="quran-text-button" type="button" disabled={activeLesson === 0} onClick={() => { setLevelFilter('الكل'); chooseLesson(activeLesson - 1) }}>الدرس السابق</button>
          <button className="quran-text-button" type="button" disabled={selectedAnswer !== null && activeLesson === tajweedLessons.length - 1} onClick={selectedAnswer === null ? () => setSelectedAnswer(-1) : nextLesson}>
            {selectedAnswer === null ? <><Check aria-hidden="true" />إظهار الإجابة</> : <><RotateCcw aria-hidden="true" />الدرس التالي</>}
          </button>
        </div>
      </article>}

      {section === 'virtues' && <article className="quran-learning-card quran-virtues-card">
        <div className="quran-section-heading is-compact">
          <span className="quran-heading-icon"><Sparkles aria-hidden="true" /></span>
          <div><h2>فضائل القرآن</h2><p>أحاديث صحيحة مع إحالة إلى مصادرها</p></div>
        </div>
        <blockquote>
          <p>«خيركم من تعلم القرآن وعلمه»</p>
          <cite><a href="https://sunnah.com/bukhari:5027" target="_blank" rel="noopener noreferrer">صحيح البخاري، ٥٠٢٧</a></cite>
        </blockquote>
        <blockquote>
          <p>«اقرؤوا القرآن فإنه يأتي يوم القيامة شفيعاً لأصحابه»</p>
          <cite><a href="https://sunnah.com/muslim:804" target="_blank" rel="noopener noreferrer">صحيح مسلم، ٨٠٤</a></cite>
        </blockquote>
        <blockquote>
          <p>«الماهر بالقرآن مع السفرة الكرام البررة، والذي يقرأ القرآن ويتتعتع فيه وهو عليه شاق له أجران»</p>
          <cite><a href="https://sunnah.com/muslim:798" target="_blank" rel="noopener noreferrer">صحيح مسلم، ٧٩٨</a></cite>
        </blockquote>
        <blockquote><p>«مثل الذي يقرأ القرآن كالأترجة طعمها طيب وريحها طيب»</p><cite><a href="https://sunnah.com/bukhari:5020" target="_blank" rel="noopener noreferrer">صحيح البخاري، ٥٠٢٠ · صحيح</a></cite></blockquote>
        <blockquote><p>«من قرأ بالآيتين من آخر سورة البقرة في ليلة كفتاه»</p><cite><a href="https://sunnah.com/bukhari:5009" target="_blank" rel="noopener noreferrer">صحيح البخاري، ٥٠٠٩ · صحيح</a></cite></blockquote>
        <blockquote><p>«تعاهدوا هذا القرآن، فوالذي نفس محمد بيده لهو أشد تفلتًا من الإبل في عُقُلِها»</p><cite><a href="https://sunnah.com/muslim:791" target="_blank" rel="noopener noreferrer">صحيح مسلم، ٧٩١ · صحيح</a></cite></blockquote>
        <p>من آداب التلاوة الإخلاص والإنصات والتدبر والعمل بما يتعلمه القارئ، مع تعاهد المحفوظ ومراجعة أهل العلم فيما يشكل.</p>
        <div className="quran-inline-actions"><button type="button" onClick={() => onOpenReference(38, 29)}><BookOpen size={15} aria-hidden="true" />آية في تدبر القرآن: ص ٢٩</button><button type="button" onClick={() => onOpenReference(47, 24)}><BookOpen size={15} aria-hidden="true" />آية في التدبر: محمد ٢٤</button></div>
        <p className="quran-source-note">قد تختلف أرقام الأحاديث باختلاف الطبعات؛ الروابط تحيل إلى مصدر التخريج.</p>
      </article>}
    </section>

  </>
}
