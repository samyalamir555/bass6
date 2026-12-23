import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Pool } from 'pg'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const dryRun = process.argv.includes('--dry-run')
const lists = JSON.parse(readFileSync(new URL('./data/adhkar-lists.json', import.meta.url), 'utf8'))

const targets = [
  { key: 'morning', slug: 'morning', label: 'أذكار الصباح' },
  { key: 'evening', slug: 'evening', label: 'أذكار المساء' },
  { key: 'wake-up', slug: 'wake-up', label: 'أذكار الاستيقاظ من النوم' },
  { key: 'sleep', slug: 'sleep', label: 'أذكار النوم' },
]

const unverifiedSource = 'قائمة الأذكار المضافة · بلا إسناد موثق'

function normalizeArabic(value) {
  return value.normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/ـ/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function dedupeKey(normalized) {
  return normalized.replace(/\s+/g, '')
}

async function quranText(entry) {
  const { surah, from, to } = entry.quran
  const result = await pool.query(
    'SELECT ayah_number, text_uthmani FROM quran_ayahs WHERE surah_number = $1 AND ayah_number BETWEEN $2 AND $3 ORDER BY ayah_number',
    [surah, from, to],
  )
  if (result.rows.length !== to - from + 1) {
    throw new Error(`Missing Quran ayahs for ${surah}:${from}-${to}`)
  }
  return result.rows.map(row => row.text_uthmani).join(' ')
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.')

  const summary = []
  for (const target of targets) {
    const category = await pool.query('SELECT slug FROM adhkar_categories WHERE slug = $1', [target.slug])
    if (!category.rowCount) throw new Error(`Category not found: ${target.slug}`)
    const list = lists[target.key] ?? []
    const existing = await pool.query('SELECT plain_text FROM adhkar_items WHERE category_slug = $1', [target.slug])
    const seen = new Set(existing.rows.map(row => dedupeKey(row.plain_text)))
    const offset = existing.rowCount
    let inserted = 0
    let skipped = 0

    for (const [index, rawEntry] of list.entries()) {
      const entry = typeof rawEntry === 'string' ? { text: rawEntry } : rawEntry
      const number = entry.n ?? index + 1
      const arabicText = entry.quran ? await quranText(entry) : entry.text
      const plainText = normalizeArabic(arabicText)
      const key = dedupeKey(plainText)
      if (!key || seen.has(key)) {
        skipped++
        continue
      }
      seen.add(key)
      const title = entry.title ?? `${target.label} · ${number}`
      const source = entry.source ?? unverifiedSource
      const hash = createHash('sha256').update(key).digest('hex')
      if (!dryRun) {
        await pool.query(
          `INSERT INTO public.adhkar_items
            (id, content_key, category_slug, item_type, title, arabic_text, plain_text, repeat_count, source, source_url, hadith_grade, explanation, virtue, audio_url, status, sort_order, created_at, updated_at)
           VALUES ($1, $2, $3, 'dhikr', $4, $5, $6, $7, $8, $9, $10, NULL, NULL, NULL, 'published', $11, now(), now())
           ON CONFLICT (content_key) DO NOTHING`,
          [
            randomUUID(),
            `list:${target.slug}:${hash}`,
            target.slug,
            title.slice(0, 160),
            arabicText.slice(0, 20000),
            plainText.slice(0, 20000),
            entry.repeatCount ?? null,
            source.slice(0, 240),
            entry.sourceUrl ?? null,
            entry.hadithGrade ?? null,
            100 + number,
          ],
        )
      }
      inserted++
    }

    summary.push({ category: target.slug, list: list.length, existing: offset, inserted, skipped })
  }

  console.log(JSON.stringify({ dryRun, summary }, null, 2))
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
}).finally(() => pool.end())
