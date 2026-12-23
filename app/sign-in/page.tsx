import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import AuthForm from '@/components/auth-form'
import { auth } from '@/lib/auth'
import { isSiteLanguage } from '@/lib/language'

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (session?.user) redirect('/#saved')
  const { next } = await searchParams
  const cookieStore = await cookies()
  const initialTheme = cookieStore.get('basseera-theme')?.value === 'light' ? 'light' : 'dark'
  const languageCookie = cookieStore.get('basseera-language')?.value
  const initialLanguage = isSiteLanguage(languageCookie) ? languageCookie : 'ar'
  return <AuthForm mode="sign-in" next={next} initialTheme={initialTheme} initialLanguage={initialLanguage} />
}
