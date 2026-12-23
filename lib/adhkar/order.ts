export const ADHKAR_SECTION_ORDER = [
  'morning',
  'evening',
  'wake-up',
  'sleep',
  'after-prayer',
  'prayer',
  'ablution',
  'mosque',
  'home',
  'food',
  'travel',
  'riding',
  'bathroom',
  'distress',
  'general-dhikr',
] as const

const sectionRankBySlug = new Map<string, number>(ADHKAR_SECTION_ORDER.map((slug, index) => [slug, index]))

export function adhkarSectionRank(slug: string) {
  return sectionRankBySlug.get(slug) ?? ADHKAR_SECTION_ORDER.length
}
