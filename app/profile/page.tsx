import type { Metadata } from 'next'
import ReflectionNotebook from '@/components/quran/reflection-notebook'

export const metadata: Metadata = {
  title: 'دفتر التدبر | الملف الشخصي | بصيرة',
  description: 'مساحة شخصية لحفظ تأملاتك وملاحظاتك القرآنية والعودة إلى الآيات المرتبطة بها.',
  robots: { index: false, follow: false },
}

export default function ProfilePage() {
  return <ReflectionNotebook />
}
