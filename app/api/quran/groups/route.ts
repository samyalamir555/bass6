import { randomBytes, randomUUID } from 'node:crypto'
import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { quranKhatmaGroupMembers, quranKhatmaGroups, user } from '@/lib/db/schema'

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  return session?.user?.id ?? null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export async function GET(request: Request) {
  const userId = await getUserId()
  if (!userId) return NextResponse.json({ error: 'Sign in to view your Quran groups.' }, { status: 401 })

  const inviteCode = new URL(request.url).searchParams.get('invite')?.trim().toUpperCase()
  if (inviteCode) {
    if (!/^[A-Z0-9_-]{8,32}$/.test(inviteCode)) return NextResponse.json({ error: 'Invalid invite code.' }, { status: 400 })
    const [group] = await db.select({ id: quranKhatmaGroups.id, name: quranKhatmaGroups.name })
      .from(quranKhatmaGroups).where(eq(quranKhatmaGroups.inviteCode, inviteCode)).limit(1)
    if (!group) return NextResponse.json({ error: 'No group was found for that invite code.' }, { status: 404 })
    const [count] = await db.select({ memberCount: sql<number>`count(*)::int` }).from(quranKhatmaGroupMembers)
      .where(eq(quranKhatmaGroupMembers.groupId, group.id))
    return NextResponse.json({ name: group.name, memberCount: Number(count?.memberCount ?? 0) }, { headers: { 'Cache-Control': 'private, no-store' } })
  }

  const memberships = await db.select({
    id: quranKhatmaGroups.id,
    ownerId: quranKhatmaGroups.ownerId,
    name: quranKhatmaGroups.name,
    inviteCode: quranKhatmaGroups.inviteCode,
    startDate: quranKhatmaGroups.startDate,
    targetDate: quranKhatmaGroups.targetDate,
    currentPage: quranKhatmaGroups.currentPage,
    role: quranKhatmaGroupMembers.role,
    createdAt: quranKhatmaGroups.createdAt,
  }).from(quranKhatmaGroupMembers)
    .innerJoin(quranKhatmaGroups, eq(quranKhatmaGroupMembers.groupId, quranKhatmaGroups.id))
    .where(eq(quranKhatmaGroupMembers.userId, userId))
    .orderBy(desc(quranKhatmaGroups.createdAt))
    .limit(100)

  const groupIds = memberships.map(group => group.id)
  const counts = groupIds.length ? await db.select({
    groupId: quranKhatmaGroupMembers.groupId,
    memberCount: sql<number>`count(*)::int`,
  }).from(quranKhatmaGroupMembers)
    .where(inArray(quranKhatmaGroupMembers.groupId, groupIds))
    .groupBy(quranKhatmaGroupMembers.groupId) : []
  const countByGroup = new Map(counts.map(item => [item.groupId, Number(item.memberCount)]))
  const members = groupIds.length ? await db.select({
    groupId: quranKhatmaGroupMembers.groupId,
    userId: quranKhatmaGroupMembers.userId,
    role: quranKhatmaGroupMembers.role,
    name: user.name,
  }).from(quranKhatmaGroupMembers)
    .innerJoin(user, eq(quranKhatmaGroupMembers.userId, user.id))
    .where(inArray(quranKhatmaGroupMembers.groupId, groupIds)) : []

  return NextResponse.json({
    groups: memberships.map(group => ({ ...group, memberCount: countByGroup.get(group.id) ?? 0, members: members.filter(member => member.groupId === group.id).map(({ groupId: _groupId, ...member }) => member) })),
  }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request) {
  const userId = await getUserId()
  if (!userId) return NextResponse.json({ error: 'Sign in to create or join a Quran group.' }, { status: 401 })

  const body: unknown = await request.json().catch(() => null)
  if (!isRecord(body) || typeof body.action !== 'string') {
    return NextResponse.json({ error: 'Invalid group request.' }, { status: 400 })
  }

  if (body.action === 'create') {
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : ''
    const startDate = body.startDate
    const targetDate = body.targetDate
    if (!name || !validDate(startDate) || !validDate(targetDate) || targetDate < startDate) {
      return NextResponse.json({ error: 'Enter a group name and a valid khatma date range.' }, { status: 400 })
    }

    const now = new Date()
    const id = randomUUID()
    const inviteCode = randomBytes(9).toString('base64url').toUpperCase()
    await db.transaction(async transaction => {
      await transaction.insert(quranKhatmaGroups).values({
        id,
        ownerId: userId,
        name,
        inviteCode,
        startDate,
        targetDate,
        currentPage: 1,
        createdAt: now,
        updatedAt: now,
      })
      await transaction.insert(quranKhatmaGroupMembers).values({
        id: randomUUID(),
        groupId: id,
        userId,
        role: 'owner',
        joinedAt: now,
      })
    })
    return NextResponse.json({ ok: true, id, inviteCode }, { status: 201 })
  }

  if (body.action === 'join') {
    const inviteCode = typeof body.inviteCode === 'string' ? body.inviteCode.trim().toUpperCase() : ''
    if (!/^[A-Z0-9_-]{8,32}$/.test(inviteCode)) return NextResponse.json({ error: 'Enter a valid invite code.' }, { status: 400 })
    const [group] = await db.select({ id: quranKhatmaGroups.id }).from(quranKhatmaGroups).where(eq(quranKhatmaGroups.inviteCode, inviteCode)).limit(1)
    if (!group) return NextResponse.json({ error: 'No group was found for that invite code.' }, { status: 404 })
    await db.insert(quranKhatmaGroupMembers).values({ id: randomUUID(), groupId: group.id, userId }).onConflictDoNothing()
    return NextResponse.json({ ok: true, groupId: group.id })
  }

  return NextResponse.json({ error: 'Unsupported group action.' }, { status: 400 })
}
