import { and, eq, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { quranKhatmaGroupMembers, quranKhatmaGroups } from '@/lib/db/schema'

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  return session?.user?.id ?? null
}

function integer(value: unknown, min: number, max: number): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

type RouteContext = { params: Promise<{ groupId: string }> }

export async function PATCH(request: Request, { params }: RouteContext) {
  const userId = await getUserId()
  if (!userId) return NextResponse.json({ error: 'Sign in to update group progress.' }, { status: 401 })
  const { groupId } = await params
  if (!groupId || groupId.length > 80) return NextResponse.json({ error: 'Invalid group.' }, { status: 400 })

  const body: unknown = await request.json().catch(() => null)
  const currentPage = isRecord(body) ? integer(body.currentPage, 1, 604) : null
  if (currentPage === null) return NextResponse.json({ error: 'Choose a page from 1 to 604.' }, { status: 400 })

  const [membership] = await db.select({ id: quranKhatmaGroupMembers.id })
    .from(quranKhatmaGroupMembers)
    .where(and(eq(quranKhatmaGroupMembers.groupId, groupId), eq(quranKhatmaGroupMembers.userId, userId)))
    .limit(1)
  if (!membership) return NextResponse.json({ error: 'Group not found.' }, { status: 404 })

  await db.update(quranKhatmaGroups).set({
    currentPage: sql<number>`GREATEST(${quranKhatmaGroups.currentPage}, ${currentPage})`,
    updatedAt: new Date(),
  }).where(eq(quranKhatmaGroups.id, groupId))
  const [updated] = await db.select({ currentPage: quranKhatmaGroups.currentPage }).from(quranKhatmaGroups).where(eq(quranKhatmaGroups.id, groupId)).limit(1)
  return NextResponse.json({ ok: true, currentPage: updated?.currentPage ?? currentPage })
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const userId = await getUserId()
  if (!userId) return NextResponse.json({ error: 'Sign in to update group membership.' }, { status: 401 })
  const { groupId } = await params
  if (!groupId || groupId.length > 80) return NextResponse.json({ error: 'Invalid group.' }, { status: 400 })

  const body: unknown = await request.json().catch(() => null)
  const action = isRecord(body) && body.action === 'delete' ? 'delete' : 'leave'
  const [membership] = await db.select({ role: quranKhatmaGroupMembers.role, ownerId: quranKhatmaGroups.ownerId })
    .from(quranKhatmaGroupMembers)
    .innerJoin(quranKhatmaGroups, eq(quranKhatmaGroupMembers.groupId, quranKhatmaGroups.id))
    .where(and(eq(quranKhatmaGroupMembers.groupId, groupId), eq(quranKhatmaGroupMembers.userId, userId)))
    .limit(1)
  if (!membership) return NextResponse.json({ error: 'Group not found.' }, { status: 404 })

  if (action === 'delete') {
    if (membership.ownerId !== userId || membership.role !== 'owner') return NextResponse.json({ error: 'Only the group owner can delete it.' }, { status: 403 })
    await db.transaction(async transaction => {
      await transaction.delete(quranKhatmaGroupMembers).where(eq(quranKhatmaGroupMembers.groupId, groupId))
      await transaction.delete(quranKhatmaGroups).where(and(eq(quranKhatmaGroups.id, groupId), eq(quranKhatmaGroups.ownerId, userId)))
    })
    return NextResponse.json({ ok: true })
  }

  if (membership.ownerId === userId) return NextResponse.json({ error: 'The owner must delete the group instead of leaving it.' }, { status: 400 })
  await db.delete(quranKhatmaGroupMembers).where(and(eq(quranKhatmaGroupMembers.groupId, groupId), eq(quranKhatmaGroupMembers.userId, userId)))
  return NextResponse.json({ ok: true })
}
