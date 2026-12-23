import { createHash, randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import catalog from '../lib/adhkar/categories.json' with { type: 'json' }

const apiRoot = 'https://api.islamic.app/v1/dhikr'
const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const categoryBySlug = new Map(catalog.map(category => [category.slug, category]))
const categoryRoutes = new Map([
  ['1', 'wake-up'], ['2', 'clothing'], ['3', 'clothing'], ['4', 'clothing'], ['5', 'clothing'],
  ['6', 'bathroom'], ['7', 'bathroom'], ['8', 'ablution'], ['9', 'ablution'],
  ['10', 'home'], ['11', 'home'], ['12', 'mosque'], ['13', 'mosque'], ['14', 'mosque'],
  ['15', 'adhan'], ['16', 'prayer'], ['17', 'prayer'], ['18', 'prayer'], ['19', 'prayer'],
  ['20', 'prayer'], ['21', 'prayer'], ['22', 'prayer'], ['23', 'salawat'], ['24', 'prayer'],
  ['25', 'after-prayer'], ['26', 'istikhara'], ['27', 'morning-evening'], ['28', 'sleep'],
  ['29', 'sleep'], ['30', 'sleep'], ['31', 'sleep'], ['32', 'prayer'], ['33', 'after-prayer'],
  ['34', 'distress'], ['35', 'distress'], ['36', 'fear'], ['37', 'fear'], ['38', 'fear'],
  ['39', 'fear'], ['40', 'fear'], ['41', 'debt'], ['42', 'distress'], ['43', 'distress'],
  ['44', 'istighfar'], ['45', 'ruqyah'], ['46', 'distress'], ['47', 'family-duas'],
  ['48', 'children-duas'], ['49', 'visiting-sick'], ['50', 'visiting-sick'], ['51', 'healing-duas'],
  ['61', 'weather'], ['62', 'weather'], ['63', 'weather'], ['64', 'weather'], ['65', 'weather'],
  ['66', 'weather'], ['67', 'moon'], ['68', 'ramadan'], ['69', 'food'], ['70', 'food'],
  ['71', 'food'], ['72', 'food'], ['73', 'ramadan'], ['74', 'ramadan'], ['75', 'ramadan'],
  ['77', 'sneezing'], ['78', 'sneezing'], ['79', 'marriage-duas'], ['80', 'marriage-duas'],
  ['81', 'marriage-duas'], ['84', 'gatherings'], ['85', 'gatherings'], ['88', 'protection-duas'],
  ['91', 'debt'], ['92', 'protection-duas'], ['95', 'travel'], ['96', 'travel'], ['97', 'travel'],
  ['98', 'travel'], ['99', 'travel'], ['100', 'travel'], ['101', 'travel'], ['102', 'travel'],
  ['103', 'travel'], ['104', 'travel'], ['105', 'travel'], ['107', 'salawat'],
  ['115', 'hajj-umrah'], ['116', 'hajj-umrah'], ['117', 'hajj-umrah'], ['118', 'hajj-umrah'],
  ['119', 'hajj-umrah'], ['120', 'hajj-umrah'], ['121', 'hajj-umrah'], ['124', 'healing-duas'],
  ['125', 'protection-duas'], ['126', 'fear'], ['128', 'ruqyah'], ['129', 'istighfar'], ['130', 'tasbih'],
  ['131', 'tasbih'],
])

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

function stripHtml(value) {
  return typeof value === 'string' ? value.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim() : ''
}

function extractSourceReference(item) {
  const body = item.en?.body ?? ''
  const match = body.match(/<span[^>]*class=["'][^"']*hisn_english_reference[^"']*["'][^>]*>([\s\S]*?)<\/span>/i)
  return stripHtml(match?.[1] ?? '')
}

function extractGrade(source) {
  if (/\bQuran\s+\d+:\d+/i.test(source)) return 'قرآن كريم'
  if (/\b(?:Al-)?Bukhari\b/i.test(source)) return 'صحيح — صحيح البخاري'
  if (/\bMuslim\b/i.test(source)) return 'صحيح — صحيح مسلم'
  if (/\bSahih\s+(?:At-)?Tirmidhi\b|\bSahih\s+(?:Ibn\s+)?Majah\b/i.test(source)) return 'صحيح — الألباني'
  const knownGrades = [
    [/Sahih Muslim/i, 'صحيح — صحيح مسلم'],
    [/Sahih al-Bukhari/i, 'صحيح — صحيح البخاري'],
    [/Sunan Abi Dawud 5081/i, 'موضوع — الألباني'],
    [/Sunan Abi Dawud 5088/i, 'صحيح — الألباني'],
    [/Sunan Abi Dawud 5090/i, 'حسن الإسناد — الألباني'],
    [/Sunan Ibn Majah 925/i, 'صحيح — دارالسلام'],
    [/al-Tirmidhi 3389/i, 'حسن غريب — الترمذي'],
    [/al-Tirmidhi 3391/i, 'حسن — الترمذي؛ صحيح — دارالسلام'],
  ]
  const known = knownGrades.find(([pattern]) => pattern.test(source))
  if (known) return known[1]
  const match = source.match(/(?:graded|classed)\s+(Sahih|Hasan(?: Gharib)?|Da['’]if|Mawdu['’]?)(?:\s+by\s+([^).,]+))?/i)
  if (!match) return null
  const grade = /^sahih$/i.test(match[1]) ? 'صحيح' : /^hasan gharib$/i.test(match[1]) ? 'حسن غريب' : /^hasan$/i.test(match[1]) ? 'حسن' : /^da/i.test(match[1]) ? 'ضعيف' : 'موضوع'
  const authority = match[2]?.trim()
  return `${grade}${authority ? ` — ${authority}` : ''}`
}

function sourceUrl(source, slug, categoryNumber) {
  const rules = [
    [/Sahih al-Bukhari\s+(\d+)/i, 'bukhari'],
    [/Sahih Muslim\s+(\d+)/i, 'muslim'],
    [/Sunan Abi Dawud\s+(\d+)/i, 'abudawud'],
    [/Sunan al-Tirmidhi\s+(\d+)/i, 'tirmidhi'],
    [/Jami.? at-Tirmidhi\s+(\d+)/i, 'tirmidhi'],
    [/Sunan an-Nasa.?i\s+(\d+)/i, 'nasai'],
    [/Sunan Ibn Majah\s+(\d+)/i, 'ibnmajah'],
  ]
  for (const [pattern, collection] of rules) {
    const match = source.match(pattern)
    if (match) return `https://sunnah.com/${collection}:${match[1]}`
  }
  if (/Quran\s+(\d+):(\d+)/i.test(source)) {
    const [, surah, ayah] = source.match(/Quran\s+(\d+):(\d+)/i)
    return `https://quran.com/${surah}/${ayah}`
  }
  return slug ? `${apiRoot}/entry/${encodeURIComponent(slug)}` : `${apiRoot}/${categoryNumber}`
}

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`)
  const payload = await response.json()
  if (payload.status !== 'OK') throw new Error(`Unexpected API response: ${url}`)
  return payload.data
}

async function runPool(entries, concurrency, worker) {
  let cursor = 0
  const workers = Array.from({ length: Math.min(concurrency, entries.length) }, async () => {
    while (cursor < entries.length) {
      const index = cursor++
      await worker(entries[index], index)
    }
  })
  await Promise.all(workers)
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.')

  const sourceIndex = await getJson(apiRoot)
  for (const category of catalog) {
    await pool.query(
      `INSERT INTO public.adhkar_categories (slug, label, group_slug, group_label, sort_order, is_active, updated_at)
       VALUES ($1, $2, $3, $4, $5, true, now())
       ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, group_slug = EXCLUDED.group_slug,
       group_label = EXCLUDED.group_label, sort_order = EXCLUDED.sort_order, updated_at = now()`,
      [category.slug, category.label, category.groupSlug, category.groupLabel, category.sortOrder],
    )
  }

  const sourceCategories = sourceIndex.categories ?? []
  const fetched = new Array(sourceCategories.length)
  const failures = []
  await runPool(sourceCategories, 5, async (sourceCategory, index) => {
    try {
      fetched[index] = await getJson(`${apiRoot}/${encodeURIComponent(sourceCategory.number)}`)
    } catch (error) {
      failures.push({ number: sourceCategory.number, error: error instanceof Error ? error.message : 'unknown error' })
    }
  })

  const categoryMetadata = new Map()
  sourceCategories.forEach((sourceCategory, index) => {
    const number = String(sourceCategory.number)
    const mappedSlug = categoryRoutes.get(number)
    const mapped = mappedSlug ? categoryBySlug.get(mappedSlug) : null
    const slug = mapped?.slug ?? `hisn-${number}`
    let targetCategory = categoryMetadata.get(slug)
    if (!targetCategory) {
      const groupSlug = mapped?.groupSlug ?? (/دعاء|الدعاء/.test(sourceCategory.ar) ? 'duas' : 'life')
      targetCategory = {
        slug,
        label: mapped?.label ?? sourceCategory.ar,
        groupSlug,
        groupLabel: mapped?.groupLabel ?? (groupSlug === 'duas' ? 'قسم الأدعية' : 'أذكار مواقف الحياة اليومية'),
        sortOrder: mapped?.sortOrder ?? 1000 + Number(number),
        sourceNumber: mapped ? null : number,
        entries: [],
      }
      categoryMetadata.set(slug, targetCategory)
    }
    const data = fetched[index]
    if (data?.duas) {
      targetCategory.entries.push(...data.duas.map(item => ({ ...item, sourceCategoryNumber: number })))
    }
  })

  for (const category of categoryMetadata.values()) {
    if (category.sourceNumber) {
      await pool.query(
        `INSERT INTO public.adhkar_categories (slug, label, group_slug, group_label, source_category_number, sort_order, is_active, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, true, now())
         ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, group_slug = EXCLUDED.group_slug,
         group_label = EXCLUDED.group_label, source_category_number = EXCLUDED.source_category_number,
         sort_order = EXCLUDED.sort_order, updated_at = now()`,
        [category.slug, category.label, category.groupSlug, category.groupLabel, category.sourceNumber, category.sortOrder],
      )
    }
  }

  const uniqueContent = new Set()
  let imported = 0
  let skipped = 0
  const sortedCategories = [...categoryMetadata.values()].sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug))
  for (const category of sortedCategories) {
    for (const [index, item] of (category.entries ?? []).entries()) {
      const arabicText = stripHtml(item.ar?.text ?? item.ar?.body)
      const plainText = normalizeArabic(arabicText)
      if (!arabicText || !plainText) { skipped++; continue }
      const hash = createHash('sha256').update(plainText).digest('hex')
      if (uniqueContent.has(hash)) { skipped++; continue }
      uniqueContent.add(hash)
      const primarySource = stripHtml(item.source?.ar ?? item.source?.en ?? '') || extractSourceReference(item)
      const source = primarySource ? `حصن المسلم · ${primarySource}` : `حصن المسلم · ${category.label} · ${item.number ?? index + 1}`
      const sourceRefUrl = sourceUrl(source, item.slug, item.sourceCategoryNumber ?? category.sourceNumber)
      const itemType = /دعاء|الدعاء/.test(category.label) || category.groupSlug === 'duas' ? 'dua' : 'dhikr'
      const title = stripHtml(item.title?.ar) || `${category.label} · ${item.number ?? index + 1}`
      const repeatCount = Number.isInteger(item.repeatCount) && item.repeatCount > 0 && item.repeatCount <= 1000 ? item.repeatCount : null
      const hadithGrade = extractGrade(primarySource)
      const virtue = stripHtml(item.virtue?.ar) || null
      const status = primarySource && hadithGrade && !/ضعيف|موضوع/.test(hadithGrade) ? 'published' : 'draft'
      const id = randomUUID()

      const result = await pool.query(
        `INSERT INTO public.adhkar_items
          (id, content_key, category_slug, item_type, title, arabic_text, plain_text, repeat_count, source, source_url, hadith_grade, explanation, virtue, audio_url, status, sort_order, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NULL, $12, NULL, $13, $14, now(), now())
         ON CONFLICT (content_key) DO UPDATE SET
           source = EXCLUDED.source,
           source_url = EXCLUDED.source_url,
           hadith_grade = COALESCE(EXCLUDED.hadith_grade, adhkar_items.hadith_grade),
           status = CASE WHEN EXCLUDED.status = 'published' THEN 'published' ELSE adhkar_items.status END,
           updated_at = now()`,
        [id, `hisn:${hash}`, category.slug, itemType, title.slice(0, 160), arabicText.slice(0, 20000), plainText.slice(0, 20000), repeatCount, source.slice(0, 240), sourceRefUrl, hadithGrade, virtue?.slice(0, 4000) ?? null, status, index],
      )
      if (result.rowCount) imported++
      else skipped++
    }
  }

  console.log(JSON.stringify({ categories: catalog.length + categoryMetadata.size, imported, skipped, failures }, null, 2))
  if (imported === 0) throw new Error('No new source entries were imported.')
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
}).finally(() => pool.end())
