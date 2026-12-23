import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Pool } from 'pg'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const dryRun = process.argv.includes('--dry-run')
const catalog = JSON.parse(readFileSync(new URL('../lib/adhkar/categories.json', import.meta.url), 'utf8'))
const lists = JSON.parse(readFileSync(new URL('./data/adhkar-lists.json', import.meta.url), 'utf8'))

const dhikrCategories = catalog
  .filter(category => category.groupSlug !== 'duas')
  .sort((a, b) => a.groupSlug.localeCompare(b.groupSlug) || a.sortOrder - b.sortOrder)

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

function cleanText(value) {
  return value.trim().replace(/\s*\.\s*$/, '')
}

function titleFromText(text) {
  const trimmed = cleanText(text)
  return trimmed.length <= 70 ? trimmed : `${trimmed.slice(0, 67).trimEnd()}…`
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

async function buildEntries(category, list) {
  const entries = []
  let skipped = 0
  for (const rawEntry of list) {
    const entry = typeof rawEntry === 'string' ? { text: rawEntry } : rawEntry
    const arabicText = entry.quran ? await quranText(entry) : cleanText(entry.text)
    const plainText = normalizeArabic(arabicText)
    const key = dedupeKey(plainText)
    if (!key) {
      skipped++
      continue
    }
    const previous = entries[entries.length - 1]
    if (previous && previous.key === key) {
      previous.repeatCount = (previous.repeatCount ?? 1) + 1
      continue
    }
    if (entries.some(item => item.key === key)) {
      skipped++
      continue
    }
    entries.push({
      arabicText,
      plainText,
      key,
      title: entry.title ?? titleFromText(arabicText),
      source: entry.source ?? unverifiedSource,
      sourceUrl: entry.sourceUrl ?? null,
      hadithGrade: entry.hadithGrade ?? null,
      repeatCount: entry.repeatCount ?? null,
    })
  }
  return { category, entries, skipped }
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.')

  const prepared = []
  for (const category of dhikrCategories) {
    const list = lists[category.slug]
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error(`Missing adhkar list for category: ${category.slug}`)
    }
    prepared.push(await buildEntries(category, list))
  }

  const summary = prepared.map(({ category, entries, skipped }) => ({
    category: category.slug,
    sourceItems: lists[category.slug].length,
    inserted: entries.length,
    skipped,
  }))

  if (dryRun) {
    console.log(JSON.stringify({ dryRun, summary }, null, 2))
    return
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(
      `DELETE FROM favorites
        WHERE item_type = 'adhkar'
          AND item_key IN (
            SELECT items.id FROM adhkar_items items
            JOIN adhkar_categories categories ON categories.slug = items.category_slug
            WHERE categories.group_slug <> 'duas'
          )`,
    )
    await client.query(
      `DELETE FROM adhkar_items items
        USING adhkar_categories categories
        WHERE categories.slug = items.category_slug AND categories.group_slug <> 'duas'`,
    )
    await client.query("DELETE FROM adhkar_categories WHERE group_slug <> 'duas'")

    for (const { category, entries } of prepared) {
      await client.query(
        `INSERT INTO public.adhkar_categories (slug, label, group_slug, group_label, sort_order, is_active, updated_at)
         VALUES ($1, $2, $3, $4, $5, true, now())`,
        [category.slug, category.label, category.groupSlug, category.groupLabel, category.sortOrder],
      )
      for (const [index, entry] of entries.entries()) {
        const hash = createHash('sha256').update(entry.key).digest('hex')
        await client.query(
          `INSERT INTO public.adhkar_items
            (id, content_key, category_slug, item_type, title, arabic_text, plain_text, repeat_count, source, source_url, hadith_grade, explanation, virtue, audio_url, status, sort_order, created_at, updated_at)
           VALUES ($1, $2, $3, 'dhikr', $4, $5, $6, $7, $8, $9, $10, NULL, NULL, NULL, 'published', $11, now(), now())
           ON CONFLICT (content_key) DO NOTHING`,
          [
            randomUUID(),
            `list:${category.slug}:${hash}`,
            category.slug,
            entry.title.slice(0, 160),
            entry.arabicText.slice(0, 20000),
            entry.plainText.slice(0, 20000),
            entry.repeatCount,
            entry.source.slice(0, 240),
            entry.sourceUrl,
            entry.hadithGrade,
            category.sortOrder * 1000 + index + 1,
          ],
        )
      }
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }

  console.log(JSON.stringify({ dryRun, summary }, null, 2))
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
}).finally(() => pool.end())
