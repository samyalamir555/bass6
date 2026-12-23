export function normalizeAdhkarSearch(value: string) {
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

export function stripAdhkarDiacritics(value: string) {
  return value.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u06D6-\u06EDـ]/g, '')
}
