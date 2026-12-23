import { and, asc, count, eq, ilike, inArray, or, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { adhkarCategories, adhkarItems } from '@/lib/db/schema'
import { normalizeAdhkarSearch } from '@/lib/adhkar/search'
import { ADHKAR_SECTION_ORDER, adhkarSectionRank } from '@/lib/adhkar/order'

const sectionRankExpression = sql<number>`case ${adhkarItems.categorySlug} ${sql.join(ADHKAR_SECTION_ORDER.map((slug, index) => sql`when ${slug} then ${index}`), sql` `)} else ${ADHKAR_SECTION_ORDER.length} end`

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const requestedGroup = params.get('group') ?? 'all'
  const group = ['daily', 'life', 'favorites', 'all'].includes(requestedGroup) ? requestedGroup : 'all'
  const itemType = params.get('type') === 'dhikr' ? 'dhikr' : null
  const requestedCategory = params.get('category')?.slice(0, 100) ?? ''
  const query = normalizeAdhkarSearch((params.get('q') ?? '').slice(0, 100)).replace(/[%_\\]/g, '')
  const pageValue = Number.parseInt(params.get('page') ?? '1', 10)
  const limitValue = Number.parseInt(params.get('limit') ?? '24', 10)
  const page = Number.isInteger(pageValue) ? Math.min(1000, Math.max(1, pageValue)) : 1
  const limit = Number.isInteger(limitValue) ? Math.min(50, Math.max(1, limitValue)) : 24
  const favoriteIds = (params.get('favorites') ?? '').split(',').filter(id => /^[a-f0-9-]{36}$/i.test(id)).slice(0, 100)

  const categories = (await db.select().from(adhkarCategories)
    .where(eq(adhkarCategories.isActive, true))
    .orderBy(asc(adhkarCategories.groupSlug), asc(adhkarCategories.sortOrder), asc(adhkarCategories.label)))
    .sort((a, b) => adhkarSectionRank(a.slug) - adhkarSectionRank(b.slug) || a.sortOrder - b.sortOrder)

  const groupedCategories = group === 'all' || group === 'favorites'
    ? categories
    : categories.filter(category => category.groupSlug === group)
  const searchableCategories = query
    ? groupedCategories.filter(category => normalizeAdhkarSearch(category.label).includes(query))
    : groupedCategories
  const categorySlugs = requestedCategory
    ? groupedCategories.some(category => category.slug === requestedCategory) ? [requestedCategory] : []
    : groupedCategories.map(category => category.slug)

  const conditions = [eq(adhkarItems.status, 'published')]
  if (categorySlugs.length) conditions.push(inArray(adhkarItems.categorySlug, categorySlugs))
  else conditions.push(eq(adhkarItems.id, '__no_results__'))
  if (itemType) conditions.push(eq(adhkarItems.itemType, itemType))
  if (group === 'favorites') {
    if (favoriteIds.length) conditions.push(inArray(adhkarItems.id, favoriteIds))
    else conditions.push(eq(adhkarItems.id, '__no_results__'))
  }
  if (query) {
    const pattern = `%${query}%`
    const searchConditions = [
      ilike(adhkarItems.title, pattern),
      ilike(adhkarItems.plainText, pattern),
      ilike(adhkarItems.source, pattern),
    ]
    if (searchableCategories.length) searchConditions.push(inArray(adhkarItems.categorySlug, searchableCategories.map(category => category.slug)))
    conditions.push(or(...searchConditions)!)
  }

  const where = and(...conditions)
  const [totalResult] = await db.select({ value: count() }).from(adhkarItems).where(where)
  const rows = await db.select().from(adhkarItems).where(where)
    .orderBy(sectionRankExpression, asc(adhkarItems.sortOrder), asc(adhkarItems.createdAt), asc(adhkarItems.id))
    .limit(limit + 1)
    .offset((page - 1) * limit)
  const hasMore = rows.length > limit
  const items = hasMore ? rows.slice(0, limit) : rows
  const categoryCounts = await db.select({ slug: adhkarItems.categorySlug, value: count() })
    .from(adhkarItems)
    .where(eq(adhkarItems.status, 'published'))
    .groupBy(adhkarItems.categorySlug)
  const countByCategory = new Map(categoryCounts.map(row => [row.slug, row.value]))

  return NextResponse.json({
    categories: categories.map(category => ({ ...category, itemCount: countByCategory.get(category.slug) ?? 0 })),
    items,
    total: totalResult?.value ?? 0,
    page,
    limit,
    hasMore,
  }, { headers: { 'Cache-Control': 'private, no-store' } })
}
