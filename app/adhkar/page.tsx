import type { Metadata } from 'next'
import { getPublicQuranAdminStatus } from '@/lib/quran/admin'
import AdhkarExperience from '@/components/adhkar/adhkar-experience'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'الأذكار المأثورة | بصيرة',
  description: 'تصفّح الأذكار بمصادرها، وابحث فيها واحفظ ما تحتاجه في مفضلتك.',
  alternates: { canonical: '/adhkar' },
}

export default async function AdhkarPage() {
  const isAdmin = await getPublicQuranAdminStatus()
  return <AdhkarExperience isAdmin={isAdmin} initialGroup="all" />
}
