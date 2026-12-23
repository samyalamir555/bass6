import { randomUUID } from 'node:crypto'
import { and, desc, eq, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import {
  quranActivity,
  quranBookmarks,
  quranKhatmas,
  quranMemorization,
  quranReadingProgress,
  quranReflections,
  quranSettings,
} from '@/lib/db/schema'
import { isQuranReciter, isQuranTafsir, isQuranTranslation } from '@/lib/quran/catalog'

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  return session?.user?.id ?? null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function integer(value: unknown, min: number, max: number): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export async function GET() {
  const userId = await getUserId()
  if (!userId) return NextResponse.json({ error: 'Sign in to sync your Quran library.' }, { status: 401 })

  const [bookmarks, progress, memorization, khatmas, activity, settings, reflections] = await Promise.all([
    db.select().from(quranBookmarks).where(eq(quranBookmarks.userId, userId)).orderBy(desc(quranBookmarks.createdAt)).limit(500),
    db.select().from(quranReadingProgress).where(eq(quranReadingProgress.userId, userId)).limit(1),
    db.select().from(quranMemorization).where(eq(quranMemorization.userId, userId)).orderBy(desc(quranMemorization.updatedAt)).limit(250),
    db.select().from(quranKhatmas).where(eq(quranKhatmas.userId, userId)).orderBy(desc(quranKhatmas.createdAt)).limit(50),
    db.select().from(quranActivity).where(eq(quranActivity.userId, userId)).orderBy(desc(quranActivity.activityDate)).limit(90),
    db.select().from(quranSettings).where(eq(quranSettings.userId, userId)).limit(1),
    db.select().from(quranReflections).where(eq(quranReflections.userId, userId)).orderBy(desc(quranReflections.updatedAt)),
  ])

  return NextResponse.json({
    bookmarks,
    progress: progress[0] ?? null,
    memorization,
    khatmas,
    activity,
    settings: settings[0] ?? null,
    reflections,
  }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request) {
  const userId = await getUserId()
  if (!userId) return NextResponse.json({ error: 'Sign in to save your Quran activity.' }, { status: 401 })

  const body: unknown = await request.json().catch(() => null)
  if (!isRecord(body) || typeof body.type !== 'string') {
    return NextResponse.json({ error: 'Invalid Quran update.' }, { status: 400 })
  }

  const now = new Date()

  if (body.type === 'bookmark') {
    const surahNumber = integer(body.surahNumber, 1, 114)
    const ayahNumber = integer(body.ayahNumber, 1, 286)
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) : null
    const collection = typeof body.collection === 'string' ? body.collection.trim().slice(0, 60) || 'المفضلة' : 'المفضلة'
    if (surahNumber === null || ayahNumber === null) return NextResponse.json({ error: 'Invalid ayah reference.' }, { status: 400 })
    const id = randomUUID()
    await db.insert(quranBookmarks).values({ id, userId, surahNumber, ayahNumber, note, collection }).onConflictDoUpdate({
      target: [quranBookmarks.userId, quranBookmarks.surahNumber, quranBookmarks.ayahNumber],
      set: { collection, ...(typeof body.note === 'string' ? { note } : {}) },
    })
    return NextResponse.json({ ok: true, id }, { status: 201 })
  }

  if (body.type === 'reflection') {
    const id = typeof body.id === 'string' && body.id.length <= 80 ? body.id : null
    const surahNumber = integer(body.surahNumber, 1, 114)
    const ayahNumber = body.ayahNumber === null || body.ayahNumber === undefined ? null : integer(body.ayahNumber, 1, 286)
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : ''
    const reflectionBody = typeof body.body === 'string' ? body.body.trim().slice(0, 5000) : ''
    if (surahNumber === null || (body.ayahNumber !== null && body.ayahNumber !== undefined && ayahNumber === null) || !title || !reflectionBody) {
      return NextResponse.json({ error: 'Enter a title and reflection with a valid Quran reference.' }, { status: 400 })
    }
    if (id) {
      await db.update(quranReflections).set({ surahNumber, ayahNumber, title, body: reflectionBody, updatedAt: now }).where(and(eq(quranReflections.id, id), eq(quranReflections.userId, userId)))
      return NextResponse.json({ ok: true, id })
    }
    const newId = randomUUID()
    await db.insert(quranReflections).values({ id: newId, userId, surahNumber, ayahNumber, title, body: reflectionBody, createdAt: now, updatedAt: now })
    return NextResponse.json({ ok: true, id: newId }, { status: 201 })
  }

  if (body.type === 'progress') {
    const surahNumber = integer(body.surahNumber, 1, 114)
    const ayahNumber = integer(body.ayahNumber, 1, 286)
    if (surahNumber === null || ayahNumber === null) return NextResponse.json({ error: 'Invalid reading position.' }, { status: 400 })
    await db.insert(quranReadingProgress).values({ userId, surahNumber, ayahNumber, updatedAt: now }).onConflictDoUpdate({
      target: quranReadingProgress.userId,
      set: { surahNumber, ayahNumber, updatedAt: now },
    })
    return NextResponse.json({ ok: true })
  }

  if (body.type === 'memorization') {
    const surahNumber = integer(body.surahNumber, 1, 114)
    const startAyah = integer(body.startAyah, 1, 286)
    const endAyah = integer(body.endAyah, 1, 286)
    const mastery = integer(body.mastery, 0, 100) ?? 0
    const status = body.status === 'review' || body.status === 'memorized' ? body.status : 'learning'
    if (surahNumber === null || startAyah === null || endAyah === null || endAyah < startAyah) {
      return NextResponse.json({ error: 'Invalid memorization range.' }, { status: 400 })
    }
    const id = randomUUID()
    await db.insert(quranMemorization).values({ id, userId, surahNumber, startAyah, endAyah, mastery, status, lastReviewedAt: now, updatedAt: now }).onConflictDoUpdate({
      target: [quranMemorization.userId, quranMemorization.surahNumber, quranMemorization.startAyah, quranMemorization.endAyah],
      set: { mastery, status, lastReviewedAt: now, updatedAt: now },
    })
    return NextResponse.json({ ok: true }, { status: 201 })
  }

  if (body.type === 'khatma') {
    const id = typeof body.id === 'string' && body.id.length <= 80 ? body.id : null
    const currentPage = integer(body.currentPage, 1, 604)
    if (id) {
      if (currentPage === null) return NextResponse.json({ error: 'Invalid current page.' }, { status: 400 })
      const completedAt = body.completed === true ? now : null
      await db.update(quranKhatmas).set({ currentPage, completedAt, updatedAt: now }).where(and(eq(quranKhatmas.id, id), eq(quranKhatmas.userId, userId)))
      return NextResponse.json({ ok: true })
    }

    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : ''
    const startDate = body.startDate
    const targetDate = body.targetDate
    if (!name || !validDate(startDate) || !validDate(targetDate) || targetDate < startDate) {
      return NextResponse.json({ error: 'Enter a valid khatma name and date range.' }, { status: 400 })
    }
    const newId = randomUUID()
    await db.insert(quranKhatmas).values({ id: newId, userId, name, startDate, targetDate, currentPage: 1, createdAt: now, updatedAt: now })
    return NextResponse.json({ ok: true, id: newId }, { status: 201 })
  }

  if (body.type === 'settings') {
    const translationEdition = typeof body.translationEdition === 'string' && isQuranTranslation(body.translationEdition) ? body.translationEdition : 'en.sahih'
    const tafsirEdition = typeof body.tafsirEdition === 'string' && isQuranTafsir(body.tafsirEdition) ? body.tafsirEdition : 'ar.muyassar'
    const reciter = typeof body.reciter === 'string' && isQuranReciter(body.reciter) ? body.reciter : 'ar.alafasy'
    const dailyPageGoal = integer(body.dailyPageGoal, 1, 604) ?? 20
    const fontScale = integer(body.fontScale, 75, 200) ?? 100
    const lineSpacing = integer(body.lineSpacing, 150, 260) ?? 200
    const fontFamily = body.fontFamily === 'naskh' ? 'naskh' : 'amiri'
    const reminderEnabled = body.reminderEnabled === true
    const reminderTime = typeof body.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.reminderTime) ? body.reminderTime : null
    if (reminderEnabled && !reminderTime) return NextResponse.json({ error: 'Choose a valid daily reminder time.' }, { status: 400 })
    await db.insert(quranSettings).values({ userId, translationEdition, tafsirEdition, reciter, dailyPageGoal, fontScale, lineSpacing, fontFamily, reminderEnabled, reminderTime, updatedAt: now }).onConflictDoUpdate({
      target: quranSettings.userId,
      set: { translationEdition, tafsirEdition, reciter, dailyPageGoal, fontScale, lineSpacing, fontFamily, reminderEnabled, reminderTime, updatedAt: now },
    })
    return NextResponse.json({ ok: true })
  }

  if (body.type === 'read') {
    const surahNumber = integer(body.surahNumber, 1, 114)
    const ayahNumber = integer(body.ayahNumber, 1, 286)
    const pageNumber = integer(body.pageNumber, 1, 604)
    const activityDate = validDate(body.activityDate) ? body.activityDate : now.toISOString().slice(0, 10)
    const khatmaId = typeof body.khatmaId === 'string' && body.khatmaId.length <= 80 ? body.khatmaId : null
    if (surahNumber === null || ayahNumber === null) return NextResponse.json({ error: 'Invalid reading position.' }, { status: 400 })
    await db.transaction(async transaction => {
      await transaction.insert(quranReadingProgress).values({ userId, surahNumber, ayahNumber, updatedAt: now }).onConflictDoUpdate({
        target: quranReadingProgress.userId,
        set: { surahNumber, ayahNumber, updatedAt: now },
      })
      await transaction.insert(quranActivity).values({ id: randomUUID(), userId, activityDate, pagesRead: 0, ayahsRead: 1, listeningSeconds: 0, createdAt: now, updatedAt: now }).onConflictDoUpdate({
        target: [quranActivity.userId, quranActivity.activityDate],
        set: { ayahsRead: sql`${quranActivity.ayahsRead} + 1`, updatedAt: now },
      })
      if (khatmaId && pageNumber !== null) {
        const [plan] = await transaction.select({ currentPage: quranKhatmas.currentPage }).from(quranKhatmas).where(and(eq(quranKhatmas.id, khatmaId), eq(quranKhatmas.userId, userId))).limit(1)
        if (plan && pageNumber > plan.currentPage) {
          await transaction.update(quranKhatmas).set({ currentPage: pageNumber, updatedAt: now }).where(and(eq(quranKhatmas.id, khatmaId), eq(quranKhatmas.userId, userId)))
        }
      }
    })
    return NextResponse.json({ ok: true })
  }

  if (body.type === 'page') {
    const pageNumber = integer(body.pageNumber, 1, 604)
    const activityDate = validDate(body.activityDate) ? body.activityDate : now.toISOString().slice(0, 10)
    const khatmaId = typeof body.khatmaId === 'string' && body.khatmaId.length <= 80 ? body.khatmaId : null
    if (pageNumber === null) return NextResponse.json({ error: 'Invalid page number.' }, { status: 400 })
    await db.transaction(async transaction => {
      await transaction.insert(quranActivity).values({ id: randomUUID(), userId, activityDate, pagesRead: 1, ayahsRead: 0, listeningSeconds: 0, createdAt: now, updatedAt: now }).onConflictDoUpdate({
        target: [quranActivity.userId, quranActivity.activityDate],
        set: { pagesRead: sql`${quranActivity.pagesRead} + 1`, updatedAt: now },
      })
      if (khatmaId) {
        const [plan] = await transaction.select({ currentPage: quranKhatmas.currentPage }).from(quranKhatmas).where(and(eq(quranKhatmas.id, khatmaId), eq(quranKhatmas.userId, userId))).limit(1)
        if (plan && pageNumber > plan.currentPage) {
          await transaction.update(quranKhatmas).set({ currentPage: pageNumber, updatedAt: now }).where(and(eq(quranKhatmas.id, khatmaId), eq(quranKhatmas.userId, userId)))
        }
      }
    })
    return NextResponse.json({ ok: true })
  }

  if (body.type === 'activity') {
    const pagesRead = integer(body.pagesRead, 0, 604) ?? 0
    const ayahsRead = integer(body.ayahsRead, 0, 6236) ?? 0
    const listeningSeconds = integer(body.listeningSeconds, 0, 86_400) ?? 0
    const activityDate = validDate(body.activityDate) ? body.activityDate : now.toISOString().slice(0, 10)
    if (pagesRead + ayahsRead + listeningSeconds === 0) return NextResponse.json({ error: 'No activity to record.' }, { status: 400 })
    await db.insert(quranActivity).values({ id: randomUUID(), userId, activityDate, pagesRead, ayahsRead, listeningSeconds, createdAt: now, updatedAt: now }).onConflictDoUpdate({
      target: [quranActivity.userId, quranActivity.activityDate],
      set: {
        pagesRead: sql`${quranActivity.pagesRead} + ${pagesRead}`,
        ayahsRead: sql`${quranActivity.ayahsRead} + ${ayahsRead}`,
        listeningSeconds: sql`${quranActivity.listeningSeconds} + ${listeningSeconds}`,
        updatedAt: now,
      },
    })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Unsupported Quran update.' }, { status: 400 })
}

export async function DELETE(request: Request) {
  const userId = await getUserId()
  if (!userId) return NextResponse.json({ error: 'Sign in to update your Quran library.' }, { status: 401 })

  const body: unknown = await request.json().catch(() => null)
  if (!isRecord(body) || typeof body.type !== 'string' || typeof body.id !== 'string' || body.id.length > 80) {
    return NextResponse.json({ error: 'Invalid delete request.' }, { status: 400 })
  }

  if (body.type === 'bookmark') {
    await db.delete(quranBookmarks).where(and(eq(quranBookmarks.id, body.id), eq(quranBookmarks.userId, userId)))
  } else if (body.type === 'memorization') {
    await db.delete(quranMemorization).where(and(eq(quranMemorization.id, body.id), eq(quranMemorization.userId, userId)))
  } else if (body.type === 'khatma') {
    await db.delete(quranKhatmas).where(and(eq(quranKhatmas.id, body.id), eq(quranKhatmas.userId, userId)))
  } else if (body.type === 'reflection') {
    await db.delete(quranReflections).where(and(eq(quranReflections.id, body.id), eq(quranReflections.userId, userId)))
  } else {
    return NextResponse.json({ error: 'Unsupported Quran item.' }, { status: 400 })
  }

  return NextResponse.json({ ok: true })
}
