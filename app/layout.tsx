import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'
import { isSiteLanguage } from '@/lib/language'
import { QuranPlayerProvider } from '@/components/quran/quran-player'
import './globals.css'

export const metadata: Metadata = {
  title: 'بصيرة | منصة المحتوى الإسلامي',
  description: 'منصة إسلامية متكاملة تضم القرآن الكريم، الأذكار، قصص الأنبياء، مواقيت الصلاة ومكتبة التراث الإسلامي.',
  applicationName: 'بصيرة',
  keywords: ['القرآن الكريم', 'الأذكار', 'السبحة الإلكترونية', 'مواقيت الصلاة', 'المحتوى الإسلامي'],
  icons: { icon: '/basseera-quran-mark.png', apple: '/basseera-quran-mark.png' },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf3e7' },
    { media: '(prefers-color-scheme: dark)', color: '#0d1b12' },
  ],
  colorScheme: 'light dark',
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies()
  const theme = cookieStore.get('basseera-theme')?.value === 'light' ? 'light' : 'dark'
  const languageCookie = cookieStore.get('basseera-language')?.value
  const language = isSiteLanguage(languageCookie) ? languageCookie : 'ar'

  return (
    <html lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'} data-theme={theme}>
      <body className="antialiased">
        <QuranPlayerProvider>{children}</QuranPlayerProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
