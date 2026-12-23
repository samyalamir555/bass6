'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Globe2, Heart, Moon, Sun, UserRound, Menu, X } from 'lucide-react'
import type { SiteLanguage } from '@/lib/language'

type AuthNavbarProps = { initialTheme: 'light' | 'dark'; initialLanguage: SiteLanguage; mode: 'sign-in' | 'sign-up' }
const languages: { code: SiteLanguage; label: string; badge: string }[] = [
  { code: 'ar', label: 'العربية', badge: 'ع' },
  { code: 'en', label: 'English', badge: 'EN' },
  { code: 'fr', label: 'Français', badge: 'FR' },
  { code: 'de', label: 'Deutsch', badge: 'DE' },
]

export default function AuthNavbar({ initialTheme, initialLanguage, mode }: AuthNavbarProps) {
  const [theme, setTheme] = useState(initialTheme)
  const [language, setLanguage] = useState(initialLanguage)
  const [languageOpen, setLanguageOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light'
    document.documentElement.dataset.theme = next
    const cookieAttributes = window.location.protocol === 'https:' ? 'SameSite=None; Secure' : 'SameSite=Lax'
    document.cookie = `basseera-theme=${next}; Path=/; Max-Age=31536000; ${cookieAttributes}`
    setTheme(next)
  }

  const selectLanguage = (next: SiteLanguage) => {
    setLanguage(next)
    setLanguageOpen(false)
    document.documentElement.lang = next
    const cookieAttributes = window.location.protocol === 'https:' ? 'SameSite=None; Secure' : 'SameSite=Lax'
    document.cookie = `basseera-language=${next}; Path=/; Max-Age=31536000; ${cookieAttributes}`
  }

  return (
    <header className="topbar auth-topbar">
      <Link className="brand" href="/" aria-label="بصيرة - الصفحة الرئيسية"><span className="brand-word">بصيرة</span></Link>
      <button className="mobile-menu icon-button" aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
      <nav className={`nav-links ${menuOpen ? 'nav-open' : ''}`} aria-label="القائمة الرئيسية">
        <Link href="/#home" onClick={() => setMenuOpen(false)}>الصفحة الرئيسية</Link>
        <Link href="/#contact" onClick={() => setMenuOpen(false)}>تواصل معنا</Link>
        <Link href="/#about" onClick={() => setMenuOpen(false)}>حول بصيرة</Link>
      </nav>
      <span className="nav-divider" aria-hidden="true" />
      <div className="nav-actions" dir="ltr">
        <Link dir="rtl" className="login-pill" href={mode === 'sign-in' ? '#auth-card' : '/sign-in'}><UserRound className="icon-green" size={18} /> تسجيل الدخول</Link>
        <span className="action-divider" aria-hidden="true" />
        <div className="nav-icons" dir="ltr">
          <Link className="nav-icon" href="/#saved" aria-label="المفضلة" title="المفضلة"><Heart className="icon-clay" size={20} /></Link>
          <button className="round-tool" aria-label={theme === 'dark' ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'} title={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'} onClick={toggleTheme}>{theme === 'dark' ? <Moon className="icon-gold" size={20} /> : <Sun className="icon-gold" size={20} />}</button>
          <div className="language-switcher">
            <button className="language-trigger" aria-label="اختيار اللغة" aria-haspopup="listbox" aria-expanded={languageOpen} title="اختيار اللغة" onClick={() => setLanguageOpen(open => !open)}><Globe2 className="icon-teal" size={21} /></button>
            {languageOpen && <div className="language-menu" role="listbox" aria-label="اللغات المتاحة">{languages.map(option => <button className="language-option" key={option.code} role="option" aria-selected={language === option.code} onClick={() => selectLanguage(option.code)}><span className="language-check">{language === option.code && <Check size={15} />}</span><span className="language-name">{option.label}</span><span className={`language-badge badge-${option.code}`}>{option.badge}</span></button>)}<button className="language-more" type="button" onClick={() => setLanguageOpen(false)}>المزيد من اللغات <span aria-hidden="true">＋</span></button></div>}
          </div>
        </div>
      </div>
    </header>
  )
}
