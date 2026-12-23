export const supportedLanguages = ['ar', 'en', 'fr', 'de'] as const

export type SiteLanguage = (typeof supportedLanguages)[number]

export function isSiteLanguage(value: string | undefined): value is SiteLanguage {
  return supportedLanguages.includes(value as SiteLanguage)
}
