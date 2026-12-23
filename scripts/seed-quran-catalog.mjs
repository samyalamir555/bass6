import { Pool } from 'pg'

const sourceUrl = 'https://api.alquran.cloud/v1/quran/quran-uthmani'
const sourceName = 'AlQuran Cloud · quran-uthmani'
const tafsirs = [
  { identifier: 'ar.muyassar', resourceId: 16, name: 'التفسير الميسر', language: 'ar', source: 'Quran.com · التفسير الميسر', sourceUrl: 'https://quran.com/tafsirs/16' },
  { identifier: 'ar.ibnkathir', resourceId: 14, name: 'تفسير ابن كثير', language: 'ar', source: 'Quran.com · ابن كثير', sourceUrl: 'https://quran.com/tafsirs/14' },
  { identifier: 'ar.tabari', resourceId: 15, name: 'تفسير الطبري', language: 'ar', source: 'Quran.com · الطبري', sourceUrl: 'https://quran.com/tafsirs/15' },
  { identifier: 'ar.qurtubi', resourceId: 90, name: 'تفسير القرطبي', language: 'ar', source: 'Quran.com · القرطبي', sourceUrl: 'https://quran.com/tafsirs/90' },
]
const reciters = [
  { identifier: 'ar.alafasy', name: 'مشاري راشد العفاسي', englishName: 'Mishary Rashid Alafasy' },
  { identifier: 'ar.abdurrahmaansudais', name: 'عبد الرحمن السديس', englishName: 'Abdurrahmaan As-Sudais' },
  { identifier: 'ar.abdullahbasfar', name: 'عبد الله بصفر', englishName: 'Abdullah Basfar' },
  { identifier: 'ar.shaatree', name: 'أبو بكر الشاطري', englishName: 'Abu Bakr Ash-Shaatree' },
  { identifier: 'ar.ahmedajamy', name: 'أحمد العجمي', englishName: 'Ahmed ibn Ali al-Ajamy' },
  { identifier: 'ar.hanirifai', name: 'هاني الرفاعي', englishName: 'Hani Rifai' },
  { identifier: 'ar.husary', name: 'محمود خليل الحصري', englishName: 'Mahmoud Khalil Al-Husary' },
  { identifier: 'ar.husarymujawwad', name: 'محمود خليل الحصري (المجود)', englishName: 'Al-Husary Mujawwad' },
  { identifier: 'ar.hudhaify', name: 'علي الحذيفي', englishName: 'Ali Al-Hudhaify' },
  { identifier: 'ar.ibrahimakhbar', name: 'إبراهيم الأخضر', englishName: 'Ibrahim Akhdar' },
  { identifier: 'ar.mahermuaiqly', name: 'ماهر المعيقلي', englishName: 'Maher Al Muaiqly' },
  { identifier: 'ar.muhammadayyoub', name: 'محمد أيوب', englishName: 'Muhammad Ayyoub' },
  { identifier: 'ar.muhammadjibreel', name: 'محمد جبريل', englishName: 'Muhammad Jibreel' },
  { identifier: 'ar.saoodshuraym', name: 'سعود الشريم', englishName: 'Saood bin Ibraaheem Ash-Shuraym' },
].map((reciter, index) => ({ ...reciter, sortOrder: index + 1 }))

const response = await fetch(sourceUrl, { headers: { Accept: 'application/json' } })
if (!response.ok) throw new Error(`Quran source returned HTTP ${response.status}`)
const payload = await response.json()
const surahs = payload.data?.surahs
const ayahs = Array.isArray(surahs) ? surahs.flatMap(surah => (surah.ayahs ?? []).map(ayah => ({ ...ayah, surah }))) : []

if (payload.code !== 200 || surahs?.length !== 114 || ayahs.length !== 6236) {
  throw new Error(`Refusing incomplete Quran source data: ${surahs?.length ?? 0} surahs, ${ayahs.length} ayahs`)
}

for (const ayah of ayahs) {
  if (!Number.isInteger(ayah.number) || !Number.isInteger(ayah.numberInSurah) || !ayah.text || !Number.isInteger(ayah.page) || !Number.isInteger(ayah.juz) || !Number.isInteger(ayah.hizbQuarter)) {
    throw new Error(`Refusing incomplete Quran metadata at global ayah ${ayah.number ?? 'unknown'}`)
  }
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 })
const client = await pool.connect()
const now = new Date()

function buildValues(rows, width) {
  const parameters = []
  const tuples = rows.map((row, rowIndex) => {
    const placeholders = row.map(value => {
      parameters.push(value)
      return `$${parameters.length}`
    })
    if (placeholders.length !== width) throw new Error('Unexpected row width')
    return `(${placeholders.join(', ')})`
  })
  return { parameters, tuples: tuples.join(', ') }
}

async function upsertRows(rows, columns, conflict, batchSize = 300) {
  for (let start = 0; start < rows.length; start += batchSize) {
    const batch = rows.slice(start, start + batchSize)
    const { parameters, tuples } = buildValues(batch, columns.names.length)
    await client.query(`INSERT INTO ${columns.table} (${columns.names.join(', ')}) VALUES ${tuples} ON CONFLICT ${conflict}`, parameters)
  }
}

try {
  await client.query('BEGIN')

  const surahRows = surahs.map(surah => [
    surah.number,
    surah.name,
    surah.englishName,
    surah.englishNameTranslation,
    surah.ayahs.length,
    surah.revelationType,
    sourceName,
  ])
  await upsertRows(surahRows, {
    table: 'public.quran_surahs',
    names: ['number', 'name', 'english_name', 'english_name_translation', 'number_of_ayahs', 'revelation_type', 'source'],
  }, '("number") DO UPDATE SET name = EXCLUDED.name, english_name = EXCLUDED.english_name, english_name_translation = EXCLUDED.english_name_translation, number_of_ayahs = EXCLUDED.number_of_ayahs, revelation_type = EXCLUDED.revelation_type, source = EXCLUDED.source, "verifiedAt" = now(), "updatedAt" = now()')

  const ayahRows = ayahs.map(ayah => [
    ayah.number,
    ayah.surah.number,
    ayah.numberInSurah,
    ayah.text,
    ayah.page,
    ayah.juz,
    ayah.hizbQuarter,
    Boolean(ayah.sajda),
    sourceName,
  ])
  await upsertRows(ayahRows, {
    table: 'public.quran_ayahs',
    names: ['global_number', 'surah_number', 'ayah_number', 'text_uthmani', 'page', 'juz', 'hizb_quarter', 'sajda', 'source'],
  }, '(global_number) DO UPDATE SET surah_number = EXCLUDED.surah_number, ayah_number = EXCLUDED.ayah_number, text_uthmani = EXCLUDED.text_uthmani, page = EXCLUDED.page, juz = EXCLUDED.juz, hizb_quarter = EXCLUDED.hizb_quarter, sajda = EXCLUDED.sajda, source = EXCLUDED.source, verified_at = now()')

  for (const tafsir of tafsirs) {
    await client.query(
      'INSERT INTO public.quran_tafsirs (identifier, "resourceId", name, language, source, "sourceUrl", "isActive", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, true, $7) ON CONFLICT (identifier) DO UPDATE SET "resourceId" = EXCLUDED."resourceId", name = EXCLUDED.name, language = EXCLUDED.language, source = EXCLUDED.source, "sourceUrl" = EXCLUDED."sourceUrl", "isActive" = true, "updatedAt" = EXCLUDED."updatedAt"',
      [tafsir.identifier, tafsir.resourceId, tafsir.name, tafsir.language, tafsir.source, tafsir.sourceUrl, now],
    )
  }

  for (const reciter of reciters) {
    await client.query(
      'INSERT INTO public.quran_reciters (identifier, name, "englishName", source, "isActive", "sortOrder", "updatedAt") VALUES ($1, $2, $3, $4, true, $5, $6) ON CONFLICT (identifier) DO UPDATE SET name = EXCLUDED.name, "englishName" = EXCLUDED."englishName", source = EXCLUDED.source, "isActive" = true, "sortOrder" = EXCLUDED."sortOrder", "updatedAt" = EXCLUDED."updatedAt"',
      [reciter.identifier, reciter.name, reciter.englishName, 'AlQuran Cloud audio edition catalog', reciter.sortOrder, now],
    )
  }

  await client.query('COMMIT')
  process.stdout.write(`Seeded ${surahs.length} surahs, ${ayahs.length} ayahs, ${tafsirs.length} tafsir sources, and ${reciters.length} reciters from verified source catalogs.\n`)
} catch (error) {
  await client.query('ROLLBACK')
  throw error
} finally {
  client.release()
  await pool.end()
}
