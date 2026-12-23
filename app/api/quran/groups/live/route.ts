import { createRealtime } from '@neon/realtime/server'
import { drizzleAdapter } from '@neon/realtime-drizzle'
import { eq } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { quranKhatmaGroupMembers, quranKhatmaGroups } from '@/lib/db/schema'

const noStore = { 'Cache-Control': 'private, no-store' }

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  const body: unknown = await request.json().catch(() => null)
  const expectedUser = typeof body === 'object' && body !== null && 'userId' in body ? body.userId : null
  if (!session?.user || expectedUser !== session.user.id) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: noStore })
  }

  const secret = process.env.NEON_REALTIME_SECRET
  const url = process.env.NEON_REALTIME_URL
  const databaseUrl = process.env.DATABASE_URL
  if (!secret || !url || !databaseUrl) {
    return Response.json({ error: 'Realtime is not configured.' }, { status: 503, headers: noStore })
  }

  const viewer = alias(quranKhatmaGroupMembers, 'viewer')
  const query = db.select({
    id: quranKhatmaGroupMembers.id,
    groupId: quranKhatmaGroupMembers.groupId,
    currentPage: quranKhatmaGroups.currentPage,
    role: quranKhatmaGroupMembers.role,
  }).from(viewer)
    .innerJoin(quranKhatmaGroups, eq(viewer.groupId, quranKhatmaGroups.id))
    .innerJoin(quranKhatmaGroupMembers, eq(quranKhatmaGroupMembers.groupId, quranKhatmaGroups.id))
    .where(eq(viewer.userId, session.user.id))

  try {
    const realtime = createRealtime({ secret, db: decodeURIComponent(new URL(databaseUrl).pathname.slice(1)), adapter: drizzleAdapter() })
    const sealedQuery = await realtime.seal({ query })
    return Response.json({ url, sealedQuery }, { headers: noStore })
  } catch {
    return Response.json({ error: 'Realtime is unavailable.' }, { status: 503, headers: noStore })
  }
}
