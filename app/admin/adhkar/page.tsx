import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import AdhkarAdminPanel from '@/components/adhkar/adhkar-admin-panel'
import { getQuranAdminContext } from '@/lib/quran/admin'

export const metadata: Metadata = {
  title: 'إدارة الأذكار والأدعية | بصيرة',
  description: 'لوحة مراجعة وإدارة نصوص الأذكار والأدعية ومصادرها.',
  robots: { index: false, follow: false },
}

export default async function AdhkarAdminPage() {
  const { user, authorized } = await getQuranAdminContext()
  if (!user) redirect('/sign-in?next=%2Fadmin%2Fadhkar')

  if (!authorized) {
    return (
      <main dir="rtl" className="min-h-dvh bg-background px-4 py-12 text-foreground md:px-8">
        <section className="mx-auto flex max-w-2xl flex-col gap-5 rounded-3xl border border-border bg-card p-7 text-center shadow-lg md:p-10">
          <p className="text-sm font-semibold text-primary">بصيرة · إدارة المحتوى</p>
          <h1 className="text-2xl font-bold">لا تملك صلاحية الوصول إلى هذه الصفحة</h1>
          <p className="text-muted-foreground">تُمنح صلاحية الإدارة عبر قائمة البريد المعتمدة أو حساب مسؤول مخوّل.</p>
          <Link href="/adhkar" className="mx-auto inline-flex min-h-10 items-center justify-center rounded-full border border-border px-5 font-semibold hover:bg-muted">العودة إلى مكتبة الأذكار</Link>
        </section>
      </main>
    )
  }

  return <AdhkarAdminPanel adminEmail={user.email ?? ''} />
}
