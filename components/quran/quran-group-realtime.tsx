'use client'

import { useCallback, useEffect, useState } from 'react'
import { createRealtimeClient, type SealedLiveQuery } from '@neon/realtime/client'
import { RealtimeProvider, useLiveQuery } from '@neon/realtime-react'
import useSWR from 'swr'

type GroupChange = { id: string; groupId: string; currentPage: number; role: string }
type LiveCredentials = { url: string; sealedQuery: SealedLiveQuery<GroupChange> }

async function getLiveCredentials(userId: string): Promise<LiveCredentials> {
  const response = await fetch('/api/quran/groups/live', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
    cache: 'no-store',
  })
  if (!response.ok) throw new Error('Realtime unavailable')
  return response.json()
}

function Subscription({ credentials, userId, onChange, locale }: { credentials: LiveCredentials; userId: string; onChange: () => void; locale: string }) {
  const [query] = useState(credentials.sealedQuery)
  const refreshQuery = useCallback(async () => (await getLiveCredentials(userId)).sealedQuery, [userId])
  const { data, status } = useLiveQuery(query, { refreshQuery })

  useEffect(() => {
    if (data !== undefined) onChange()
  }, [data, onChange])

  if (status === 'live') return <p className="quran-community-message" role="status">{locale === 'ar' ? 'المزامنة المباشرة متصلة' : 'Live sync connected'}</p>
  if (status === 'error' || status === 'stale') return <p className="quran-community-message" role="status">{locale === 'ar' ? 'المزامنة المباشرة غير متاحة حاليًا؛ تُحدّث المجموعات دوريًا.' : 'Live sync is unavailable; groups refresh periodically.'}</p>
  return <p className="quran-community-message" role="status">{locale === 'ar' ? 'جارٍ الاتصال بالمزامنة المباشرة…' : 'Connecting live sync…'}</p>
}

function LiveConnection({ credentials, userId, onChange, locale }: { credentials: LiveCredentials; userId: string; onChange: () => void; locale: string }) {
  const [client] = useState(() => createRealtimeClient({ url: credentials.url }))
  return <RealtimeProvider client={client}><Subscription credentials={credentials} userId={userId} onChange={onChange} locale={locale} /></RealtimeProvider>
}

export function QuranGroupRealtime({ userId, onChange, locale }: { userId: string; onChange: () => void; locale: string }) {
  const { data, error } = useSWR(['group-live', userId], ([, id]) => getLiveCredentials(id), { revalidateOnFocus: false, shouldRetryOnError: false })
  if (error) return <p className="quran-community-message" role="status">{locale === 'ar' ? 'المزامنة المباشرة غير متاحة حاليًا؛ تُحدّث المجموعات دوريًا.' : 'Live sync is unavailable; groups refresh periodically.'}</p>
  if (!data) return null
  return <LiveConnection key={`${userId}:${data.sealedQuery.queryFingerprint}`} credentials={data} userId={userId} onChange={onChange} locale={locale} />
}
