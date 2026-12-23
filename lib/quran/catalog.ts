export const quranTranslations = [
  { identifier: 'en.sahih', language: 'en', name: 'Saheeh International' },
  { identifier: 'fr.hamidullah', language: 'fr', name: 'Muhammad Hamidullah' },
  { identifier: 'de.bubenheim', language: 'de', name: 'Bubenheim & Elyas' },
  { identifier: 'es.cortes', language: 'es', name: 'Julio Cortes' },
  { identifier: 'it.piccardo', language: 'it', name: 'Hamza Roberto Piccardo' },
  { identifier: 'tr.diyanet', language: 'tr', name: 'Diyanet Isleri' },
  { identifier: 'ru.kuliev', language: 'ru', name: 'Elmir Kuliev' },
  { identifier: 'zh.jian', language: 'zh', name: 'Ma Jian' },
  { identifier: 'id.indonesian', language: 'id', name: 'Terjemahan Bahasa Indonesia' },
  { identifier: 'ur.jalandhry', language: 'ur', name: 'Fateh Muhammad Jalandhry' },
  { identifier: 'bn.bengali', language: 'bn', name: 'Muhiuddin Khan' },
  { identifier: 'ms.basmeih', language: 'ms', name: 'Abdullah Muhammad Basmeih' },
] as const

export const quranTafsirs = [
  { identifier: 'ar.muyassar', resourceId: 16, name: 'التفسير الميسر', source: 'Quran.com · التفسير الميسر' },
  { identifier: 'ar.ibnkathir', resourceId: 14, name: 'تفسير ابن كثير', source: 'Quran.com · ابن كثير' },
  { identifier: 'ar.tabari', resourceId: 15, name: 'تفسير الطبري', source: 'Quran.com · الطبري' },
  { identifier: 'ar.qurtubi', resourceId: 90, name: 'تفسير القرطبي', source: 'Quran.com · القرطبي' },
] as const

export const quranReciters = [
  { identifier: 'ar.abdulbasitmurattal', name: 'عبد الباسط عبد الصمد (المرتل)', englishName: 'Abdul Basit Murattal' },
  { identifier: 'ar.abdulsamad', name: 'عبد الباسط عبد الصمد', englishName: 'Abdul Basit Abdus Samad' },
  { identifier: 'ar.minshawi', name: 'محمد صديق المنشاوي', englishName: 'Mohammed Siddiq Al-Minshawi' },
  { identifier: 'ar.minshawimujawwad', name: 'محمد صديق المنشاوي (المجود)', englishName: 'Al-Minshawi Mujawwad' },
  { identifier: 'ar.aymanswoaid', name: 'أيمن سويد', englishName: 'Ayman Sowaid' },
  { identifier: 'ar.parhizgar', name: 'شهريار پرهیزگار', englishName: 'Shahriar Parhizgar' },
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
] as const

export const isQuranTranslation = (value: string) =>
  quranTranslations.some(edition => edition.identifier === value)

export const isQuranTafsir = (value: string) =>
  quranTafsirs.some(edition => edition.identifier === value)

export const isQuranReciter = (value: string) =>
  quranReciters.some(reciter => reciter.identifier === value)
