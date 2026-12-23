'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LoaderCircle, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import type { SiteLanguage } from '@/lib/language'
import AuthNavbar from '@/components/auth-navbar'
import RamadanSky from '@/components/ramadan-sky'

type AuthFormProps = { mode: 'sign-in' | 'sign-up'; next?: string; initialTheme: 'light' | 'dark'; initialLanguage: SiteLanguage }

export default function AuthForm({ mode, next, initialTheme, initialLanguage }: AuthFormProps) {
  const router = useRouter()
  const isSignUp = mode === 'sign-up'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
        : await authClient.signIn.email({ email: email.trim(), password, rememberMe })
      if (result.error) throw new Error(result.error.message)
      const destination = next?.startsWith('/') && !next.startsWith('//') ? next : '/#saved'
      router.push(destination)
      router.refresh()
    } catch {
      setError(isSignUp
        ? 'تعذر إنشاء الحساب. تحقق من البيانات وحاول مرة أخرى.'
        : 'تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page" dir="rtl">
      <RamadanSky />
      <AuthNavbar initialTheme={initialTheme} initialLanguage={initialLanguage} mode={mode} />
      <section className="auth-card" id="auth-card">
        <div className="auth-ornament" aria-hidden="true"><LockKeyhole className="icon-gold" size={25} /></div>
        <h1>{isSignUp ? 'أنشئ حسابك في بصيرة' : 'مرحبًا بك في بصيرة'}</h1>
        <p>{isSignUp ? 'أنشئ حسابًا للوصول إلى خدمات المنصة' : 'سجّل دخولك للوصول إلى جميع خدمات المنصة'}</p>
        <div className="auth-divider" aria-hidden="true"><span /><i /><span /></div>
        <form onSubmit={submit} className="auth-form">
          {isSignUp && <label className="auth-field"><span className="sr-only">الاسم الكامل</span><span className="auth-input-wrap"><UserRound className="auth-field-icon icon-green" size={19} /><input autoComplete="name" value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={80} placeholder="الاسم الكامل" required /></span></label>}
          <label className="auth-field"><span className="sr-only">البريد الإلكتروني</span><span className="auth-input-wrap"><Mail className="auth-field-icon icon-gold" size={20} /><input type="email" autoComplete="email" inputMode="email" value={email} onChange={event => setEmail(event.target.value)} maxLength={254} placeholder="البريد الإلكتروني" required /></span></label>
          <label className="auth-field"><span className="sr-only">كلمة المرور</span><span className="auth-input-wrap"><LockKeyhole className="auth-field-icon icon-gold" size={20} /><input type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} minLength={8} maxLength={128} placeholder="كلمة المرور" required /></span></label>
          {!isSignUp && <label className="remember-me"><input type="checkbox" checked={rememberMe} onChange={event => setRememberMe(event.target.checked)} /><span>تذكّرني</span></label>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="button button-gold auth-submit" type="submit" disabled={loading}>
            {loading ? <LoaderCircle className="spinner" size={17} /> : <LockKeyhole className="icon-green" size={16} />}
            {loading ? 'جارٍ التحقق...' : isSignUp ? 'إنشاء حساب' : 'تسجيل الدخول'}
          </button>
        </form>
        <p className="auth-switch">{isSignUp ? 'لديك حساب بالفعل؟' : 'ليس لديك حساب؟'} <Link href={isSignUp ? `/sign-in${next ? `?next=${encodeURIComponent(next)}` : ''}` : `/sign-up${next ? `?next=${encodeURIComponent(next)}` : ''}`}>{isSignUp ? 'سجّل الدخول' : 'إنشاء حساب جديد'}</Link></p>
        <span className="auth-privacy">تُخزّن بيانات حسابك ومفضلتك بأمان في قاعدة بيانات Neon.</span>
      </section>
    </main>
  )
}
