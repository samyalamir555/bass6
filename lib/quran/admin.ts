import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { quranAdmins } from '@/lib/db/schema'

export async function isQuranAdmin(user: { id: string; email?: string | null } | null | undefined) {
  if (!user?.id) return false

  const allowlistedEmails = new Set(
    (process.env.QURAN_ADMIN_EMAILS ?? '')
      .split(',')
      .map(email => email.trim().toLocaleLowerCase())
      .filter(Boolean),
  )
  if (user.email && allowlistedEmails.has(user.email.toLocaleLowerCase())) return true

  const [grant] = await db.select({ userId: quranAdmins.userId })
    .from(quranAdmins)
    .where(eq(quranAdmins.userId, user.id))
    .limit(1)
  return Boolean(grant)
}

export async function getQuranAdminContext() {
  const session = await auth.api.getSession({ headers: await headers() })
  const user = session?.user ?? null
  return { user, authorized: user ? await isQuranAdmin(user) : false }
}

export async function getPublicQuranAdminStatus() {
  if (!process.env.DATABASE_URL) return false

  try {
    return (await getQuranAdminContext()).authorized
  } catch (error) {
    console.error('Unable to check Quran admin access on a public page:', error)
    return false
  }
}
