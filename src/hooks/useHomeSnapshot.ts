import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { MessageRow, Profile } from './useChatRoom'

type HomeSnapshot = {
  profiles: Record<string, Profile>
  latestMessage: MessageRow | null
  loading: boolean
}

// Read-only view of the room for the dashboard: who is here, the partner's
// current mood and the last message. It deliberately does not mark anything
// as read, so opening the app does not clear unread badges.
export function useHomeSnapshot(user: User | null): HomeSnapshot {
  const [profiles, setProfiles] = useState<Record<string, Profile>>({})
  const [latestMessage, setLatestMessage] = useState<MessageRow | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    let cancelled = false

    const refreshLatest = async () => {
      const { data } = await supabase
        .from('messages')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1)
      if (!cancelled) setLatestMessage((data?.[0] as MessageRow) ?? null)
    }

    const load = async () => {
      const [{ data: profileRows }] = await Promise.all([
        supabase.from('profiles').select('*'),
        refreshLatest(),
      ])
      if (cancelled) return
      if (profileRows) {
        setProfiles(
          Object.fromEntries((profileRows as Profile[]).map((p) => [p.id, p])),
        )
      }
      setLoading(false)
    }

    void load()

    const channel = supabase
      .channel('love-dashboard-home')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        (payload) => {
          const row = payload.new as Profile
          if (!row?.id) return
          setProfiles((prev) => ({ ...prev, [row.id]: { ...prev[row.id], ...row } }))
        },
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => setLatestMessage(payload.new as MessageRow),
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as MessageRow
          setLatestMessage((prev) => (prev && prev.id === row.id ? row : prev))
        },
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'messages' },
        () => {
          void refreshLatest()
        },
      )
      .subscribe()

    return () => {
      cancelled = true
      void supabase.removeChannel(channel)
    }
  }, [user])

  return { profiles, latestMessage, loading }
}
