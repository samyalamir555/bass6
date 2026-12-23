export type AdhkarCategory = {
  slug: string
  label: string
  groupSlug: 'daily' | 'life' | 'duas' | string
  groupLabel: string
  sourceCategoryNumber: string | null
  sortOrder: number
  isActive: boolean
  itemCount?: number
}

export type AdhkarItem = {
  id: string
  categorySlug: string
  itemType: 'dhikr' | 'dua'
  title: string
  arabicText: string
  plainText: string
  repeatCount: number | null
  source: string
  sourceUrl: string | null
  hadithGrade: string | null
  explanation: string | null
  virtue: string | null
  audioUrl: string | null
  status: 'draft' | 'reviewed' | 'published'
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export type AdhkarResponse = {
  categories: AdhkarCategory[]
  items: AdhkarItem[]
  total: number
  page: number
  limit: number
  hasMore: boolean
}
