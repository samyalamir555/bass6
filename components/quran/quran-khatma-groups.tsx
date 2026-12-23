'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { useRouter } from 'next/navigation'
import { BookOpen, Check, Copy, Link2, LogIn, Plus, UsersRound } from 'lucide-react'
import { quranLocales } from '@/lib/quran/i18n'
import { QuranGroupRealtime } from '@/components/quran/quran-group-realtime'

type QuranKhatmaGroup = {
  id: string
  ownerId: string
  name: string
  inviteCode: string
  startDate: string
  targetDate: string
  currentPage: number
  role: string
  memberCount: number
  members: { userId: string; name: string; role: string }[]
}

type InvitationPreview = { name: string; memberCount: number }

type Copy = {
  title: string
  description: string
  signIn: string
  createTitle: string
  groupName: string
  groupDuration: string
  days30: string
  days60: string
  days90: string
  create: string
  joinTitle: string
  inviteCode: string
  join: string
  empty: string
  members: string
  owner: string
  member: string
  progress: string
  page: string
  saveProgress: string
  inviteLink: string
  delete: string
  leave: string
  deleteConfirm: string
  leaveConfirm: string
  created: string
  joined: string
  saved: string
  removed: string
  linkCopied: string
  copyFailed: string
  loadError: string
  namePlaceholder: string
  invitePlaceholder: string
  loading: string
  daysLeft: string
}

const copyByLanguage: Record<'ar' | 'en', Copy> = {
  ar: {
    title: 'ختمة جماعية',
    description: 'ابدأ ختمة مع الأهل أو الأصدقاء، وشارك تقدمكم خطوة بخطوة.',
    signIn: 'سجّل الدخول لإنشاء ختمة جماعية والانضمام إليها.',
    createTitle: 'أنشئ مجموعة',
    groupName: 'اسم المجموعة',
    groupDuration: 'مدة الختمة',
    days30: '30 يومًا',
    days60: '60 يومًا',
    days90: '90 يومًا',
    create: 'إنشاء المجموعة',
    joinTitle: 'انضم إلى مجموعة',
    inviteCode: 'رمز الدعوة',
    join: 'انضمام',
    empty: 'لا توجد مجموعات بعد. أنشئ مجموعة أو انضم برمز دعوة.',
    members: 'أعضاء',
    owner: 'منشئ المجموعة',
    member: 'عضو',
    progress: 'التقدم المشترك',
    page: 'رقم الصفحة الحالية',
    saveProgress: 'تحديث التقدم',
    inviteLink: 'نسخ رابط الدعوة',
    delete: 'حذف المجموعة',
    leave: 'مغادرة',
    deleteConfirm: 'هل تريد حذف هذه المجموعة نهائيًا؟',
    leaveConfirm: 'هل تريد مغادرة هذه المجموعة؟',
    created: 'تم إنشاء المجموعة.',
    joined: 'أصبحت عضوًا في المجموعة.',
    saved: 'تم تحديث تقدم المجموعة.',
    removed: 'تم تحديث عضوية المجموعة.',
    linkCopied: 'تم نسخ رابط الدعوة.',
    copyFailed: 'تعذر نسخ الرابط. يمكنك مشاركة الرمز يدويًا:',
    loadError: 'تعذر تحميل المجموعات الآن.',
    namePlaceholder: 'مثال: ختمة العائلة',
    invitePlaceholder: 'أدخل رمز الدعوة',
    loading: 'جارٍ تحميل المجموعات…',
    daysLeft: 'موعد الإتمام',
  },
  en: {
    title: 'Group khatma',
    description: 'Read the Quran together with family or friends and follow your shared progress.',
    signIn: 'Sign in to create or join a group khatma.',
    createTitle: 'Create a group',
    groupName: 'Group name',
    groupDuration: 'Khatma duration',
    days30: '30 days',
    days60: '60 days',
    days90: '90 days',
    create: 'Create group',
    joinTitle: 'Join a group',
    inviteCode: 'Invite code',
    join: 'Join',
    empty: 'No groups yet. Create one or join with an invite code.',
    members: 'members',
    owner: 'Group owner',
    member: 'Member',
    progress: 'Shared progress',
    page: 'Current page',
    saveProgress: 'Update progress',
    inviteLink: 'Copy invite link',
    delete: 'Delete group',
    leave: 'Leave',
    deleteConfirm: 'Delete this group permanently?',
    leaveConfirm: 'Leave this group?',
    created: 'Group created.',
    joined: 'You joined the group.',
    saved: 'Group progress updated.',
    removed: 'Group membership updated.',
    linkCopied: 'Invite link copied.',
    copyFailed: 'Could not copy. Share this code instead:',
    loadError: 'Groups could not be loaded.',
    namePlaceholder: 'For example, family khatma',
    invitePlaceholder: 'Enter an invite code',
    loading: 'Loading groups…',
    daysLeft: 'Target date',
  },
}

async function fetchGroups(): Promise<QuranKhatmaGroup[]> {
  const response = await fetch('/api/quran/groups')
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error || 'Groups could not be loaded.')
  return payload.groups as QuranKhatmaGroup[]
}

function dateForInput(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function QuranKhatmaGroups({ locale, userId, returnPath = '/quran' }: { locale: string; userId?: string; returnPath?: string }) {
  const router = useRouter()
  const signedIn = Boolean(userId)
  const language = locale === 'ar' ? 'ar' : 'en'
  const copy = copyByLanguage[language]
  const dateLocale = quranLocales.find(item => item.code === locale) ? locale : 'en'
  const { data: groups = [], error, isLoading, mutate } = useSWR<QuranKhatmaGroup[]>(userId ? ['/api/quran/groups', userId] : null, fetchGroups, { refreshInterval: 30000 })
  const refreshGroups = useCallback(() => { void mutate() }, [mutate])
  const [groupName, setGroupName] = useState('')
  const [duration, setDuration] = useState(30)
  const [inviteCode, setInviteCode] = useState('')
  const [pageDrafts, setPageDrafts] = useState<Record<string, number>>({})
  const [busyKey, setBusyKey] = useState('')
  const [status, setStatus] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const validInvite = /^[A-Z0-9_-]{8,32}$/.test(inviteCode.trim())
  const { data: invitation, error: invitationError, isLoading: invitationLoading } = useSWR<InvitationPreview>(
    signedIn && validInvite ? `/api/quran/groups?invite=${encodeURIComponent(inviteCode.trim())}` : null,
    async url => {
      const response = await fetch(url)
      if (!response.ok) throw new Error('Invalid invitation')
      return response.json()
    },
    { shouldRetryOnError: false },
  )
  const nextPath = inviteCode ? `${returnPath.split('#')[0]}?join=${encodeURIComponent(inviteCode)}${returnPath.includes('#') ? `#${returnPath.split('#')[1]}` : ''}` : returnPath
  const signInUrl = `/sign-in?next=${encodeURIComponent(nextPath)}`

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('join')
    if (code) setInviteCode(code.trim().toUpperCase())
  }, [])

  async function sendRequest(path: string, method: 'POST' | 'PATCH' | 'DELETE', body: Record<string, unknown>, successMessage: string, key: string) {
    if (!signedIn) {
      router.push(signInUrl)
      return
    }

    setBusyKey(key)
    setErrorMessage('')
    setStatus('')
    try {
      const response = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'Unable to update this group.')
      await mutate()
      setStatus(successMessage)
      if (body.action === 'create') setGroupName('')
      if (body.action === 'join') setInviteCode('')
      if (method === 'PATCH') setPageDrafts(current => {
        const next = { ...current }
        delete next[key.replace(/^progress-/, '')]
        return next
      })
      if (method === 'DELETE') setPageDrafts(current => {
        const next = { ...current }
        delete next[key]
        return next
      })
    } catch (requestError) {
      setErrorMessage(requestError instanceof Error ? requestError.message : 'Unable to update this group.')
    } finally {
      setBusyKey('')
    }
  }

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const start = new Date()
    const target = new Date()
    target.setDate(target.getDate() + duration)
    await sendRequest('/api/quran/groups', 'POST', {
      action: 'create',
      name: groupName,
      startDate: dateForInput(start),
      targetDate: dateForInput(target),
    }, copy.created, 'create')
  }

  async function joinGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await sendRequest('/api/quran/groups', 'POST', { action: 'join', inviteCode: inviteCode.trim().toUpperCase() }, copy.joined, 'join')
  }

  async function copyInviteLink(code: string) {
    const invitation = new URL(returnPath, window.location.origin)
    invitation.searchParams.set('join', code)
    try {
      await navigator.clipboard.writeText(invitation.toString())
      setStatus(copy.linkCopied)
      setErrorMessage('')
    } catch {
      setErrorMessage(`${copy.copyFailed} ${code}`)
      setStatus('')
    }
  }

  function confirmRemoval(group: QuranKhatmaGroup) {
    const owner = group.role === 'owner'
    const confirmed = window.confirm(owner ? copy.deleteConfirm : copy.leaveConfirm)
    if (!confirmed) return
    void sendRequest(`/api/quran/groups/${encodeURIComponent(group.id)}`, 'DELETE', { action: owner ? 'delete' : 'leave' }, copy.removed, group.id)
  }

  return (
    <section className="quran-community-section" aria-labelledby="quran-community-title">
      <div className="quran-community-heading">
        <span className="quran-heading-icon"><UsersRound size={20} /></span>
        <div>
          <h2 id="quran-community-title">{copy.title}</h2>
          <p>{copy.description}</p>
        </div>
      </div>

      {!signedIn ? <div className="quran-community-signin">
        <p>{copy.signIn}</p>
        <button className="quran-secondary-button" type="button" onClick={() => router.push(signInUrl)}><LogIn size={15} />{language === 'ar' ? 'تسجيل الدخول' : 'Sign in'}</button>
      </div> : <>
        <div className="quran-group-forms">
          <form className="quran-group-form" onSubmit={event => void createGroup(event)}>
            <h3><Plus size={16} />{copy.createTitle}</h3>
            <label><span>{copy.groupName}</span><input value={groupName} maxLength={80} onChange={event => setGroupName(event.target.value)} placeholder={copy.namePlaceholder} required /></label>
            <label><span>{copy.groupDuration}</span><select value={duration} onChange={event => setDuration(Number(event.target.value))}><option value={30}>{copy.days30}</option><option value={60}>{copy.days60}</option><option value={90}>{copy.days90}</option></select></label>
            <button className="quran-primary-button" type="submit" disabled={busyKey === 'create'}>{copy.create}</button>
          </form>
          <form className="quran-group-form" onSubmit={event => void joinGroup(event)}>
            <h3><Link2 size={16} />{copy.joinTitle}</h3>
            <label><span>{copy.inviteCode}</span><input value={inviteCode} maxLength={32} autoCapitalize="characters" onChange={event => setInviteCode(event.target.value.toUpperCase())} placeholder={copy.invitePlaceholder} required /></label>
            {invitationLoading && <p role="status">{language === 'ar' ? 'جارٍ التحقق من الرمز…' : 'Checking invitation…'}</p>}
            {invitation && <p role="status"><strong>{invitation.name}</strong> · {invitation.memberCount} {copy.members}</p>}
            {invitationError && <p role="alert">{language === 'ar' ? 'لم يتم العثور على غرفة بهذا الرمز.' : 'No group was found for this code.'}</p>}
            <button className="quran-secondary-button" type="submit" disabled={Boolean(busyKey) || !invitation}>{copy.join}</button>
          </form>
        </div>

        {userId ? <QuranGroupRealtime userId={userId} onChange={refreshGroups} locale={language} /> : null}
        {isLoading ? <p className="quran-community-message">{copy.loading}</p> : null}
        {error ? <p className="quran-community-message is-error" role="alert">{copy.loadError}</p> : null}
        {errorMessage ? <p className="quran-community-message is-error" role="alert">{errorMessage}</p> : null}
        {status ? <p className="quran-community-message" role="status"><Check size={15} />{status}</p> : null}

        {groups.length ? <div className="quran-group-list">
          {groups.map(group => {
            const progress = Math.min(100, Math.round((group.currentPage / 604) * 100))
            const isOwner = group.role === 'owner'
            const page = Math.max(group.currentPage, pageDrafts[group.id] ?? group.currentPage)
            const targetDate = new Date(`${group.targetDate}T00:00:00`)
            return <article className="quran-group-card" key={group.id}>
              <div className="quran-group-card-head">
                <div><span className="quran-group-role">{isOwner ? copy.owner : copy.member}</span><h3>{group.name}</h3></div>
                <span className="quran-group-count"><UsersRound size={14} />{new Intl.NumberFormat(dateLocale).format(group.memberCount)} {copy.members}</span>
              </div>
              <div className="quran-group-meta"><span>{copy.inviteCode}: <bdi>{group.inviteCode}</bdi></span></div>
              <div className="quran-group-meta"><UsersRound size={14} /><span>{group.members.map(member => `${member.name}${member.role === 'owner' ? ` (${copy.owner})` : ''}`).join('، ')}</span></div>
              <div className="quran-group-progress-label"><span>{copy.progress}</span><strong>{new Intl.NumberFormat(dateLocale).format(group.currentPage)} / 604 · {progress}%</strong></div>
              <div className="quran-group-progress-track" role="progressbar" aria-label={`${copy.progress}: ${progress}%`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div>
              <div className="quran-group-meta"><BookOpen size={14} /><span>{copy.daysLeft}: {new Intl.DateTimeFormat(dateLocale, { day: 'numeric', month: 'short', year: 'numeric' }).format(targetDate)}</span></div>
              <form className="quran-group-progress-form" onSubmit={event => {
                event.preventDefault()
                void sendRequest(`/api/quran/groups/${encodeURIComponent(group.id)}`, 'PATCH', { currentPage: page }, copy.saved, `progress-${group.id}`)
              }}>
                <label htmlFor={`quran-group-page-${group.id}`}>{copy.page}</label>
                <input id={`quran-group-page-${group.id}`} type="number" min={group.currentPage} max="604" value={page} onChange={event => setPageDrafts(current => ({ ...current, [group.id]: Math.min(604, Math.max(group.currentPage, Number(event.target.value) || group.currentPage)) }))} />
                <button className="quran-secondary-button" type="submit" disabled={busyKey === `progress-${group.id}`}>{copy.saveProgress}</button>
              </form>
              <div className="quran-group-actions">
                <button type="button" onClick={() => void copyInviteLink(group.inviteCode)}><Copy size={14} />{copy.inviteLink}</button>
                <button type="button" onClick={() => confirmRemoval(group)}>{isOwner ? copy.delete : copy.leave}</button>
              </div>
            </article>
          })}
        </div> : !isLoading && !error ? <p className="quran-community-empty">{copy.empty}</p> : null}
      </>}
    </section>
  )
}
