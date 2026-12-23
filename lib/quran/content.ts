export const quranContentCategories = [
  { id: 'quran_studies', label: 'علوم القرآن' },
  { id: 'asbab_al_nuzul', label: 'أسباب النزول' },
  { id: 'vocabulary', label: 'غريب القرآن والمفردات' },
  { id: 'tajweed', label: 'التجويد' },
  { id: 'virtues', label: 'فضائل القرآن' },
  { id: 'reflection', label: 'تدبر وتأمل' },
  { id: 'related_verses', label: 'آيات حسب الموضوع' },
] as const

export type QuranContentCategory = (typeof quranContentCategories)[number]['id']

export function isQuranContentCategory(value: unknown): value is QuranContentCategory {
  return typeof value === 'string' && quranContentCategories.some(category => category.id === value)
}
