import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RealtimeChannel, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export type Profile = {
  id: string
  email: string | null
  display_name: string | null
  avatar_url: string | null
  last_seen_at: string
}

export type MessageRow = {
  id: string
  sender_id: string
  content: string
  created_at: string
}

type PresenceMeta = {
  user_id: string
  online_at: string
}

const TYPING_IDLE_MS = 2000
const TYPING_THROTTLE_MS = 1500
const TYPING_SAFETY_CLEAR_MS = 4000

export function useChatRoom(user: User | null) {
  const [messages, setMessages] = useState<MessageRow[]>([])
  const [profiles, setProfiles] = useState<Record<string, Profile>>({})
  const [onlineIds, setOnlineIds] = useState<string[]>([])
  const [typingIds, setTypingIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  const channelRef = useRef<RealtimeChannel | null>(null)
  const subscribedRef = useRef(false)
  const typingTimeoutRef = useRef<number | null>(null)
  const lastTypingSentRef = useRef(0)
  const typingClearTimersRef = useRef<Record<string, number>>({})

  // Load profiles and recent messages; make sure this user has a profile row.
  useEffect(() => {
    if (!user) return
    let cancelled = false

    const load = async () => {
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert(
          { id: user.id, email: user.email },
          { onConflict: 'id', ignoreDuplicates: true },
        )
      if (profileError) console.error('Could not create profile:', profileError)

      const [{ data: profileRows }, { data: messageRows }] = await Promise.all([
        supabase.from('profiles').select('*'),
        supabase
          .from('messages')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(200),
      ])

      if (cancelled) return
      if (profileRows) {
        setProfiles(
          Object.fromEntries((profileRows as Profile[]).map((p) => [p.id, p])),
        )
      }
      if (messageRows) setMessages(messageRows as MessageRow[])
      setLoading(false)
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  // Heartbeat so "last seen" stays fresh while this user is online.
  useEffect(() => {
    if (!user) return
    const touch = () => {
      void supabase
        .from('profiles')
        .update({ last_seen_at: new Date().toISOString() })
        .eq('id', user.id)
    }
    touch()
    const interval = window.setInterval(touch, 60_000)
    return () => window.clearInterval(interval)
  }, [user])

  // Realtime channel: new messages, profile updates, presence, typing.
  useEffect(() => {
    if (!user) return

    const channel = supabase.channel('private-chat-room', {
      config: {
        presence: { key: user.id },
        broadcast: { self: false },
      },
    })
    channelRef.current = channel

    channel
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as MessageRow
          setMessages((prev) =>
            prev.some((m) => m.id === row.id) ? prev : [...prev, row],
          )
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles' },
        (payload) => {
          const row = payload.new as Profile
          setProfiles((prev) => ({ ...prev, [row.id]: row }))
        },
      )
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<PresenceMeta>()
        setOnlineIds(Object.values(state).flat().map((p) => p.user_id))
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        const { user_id, typing } = payload as {
          user_id: string
          typing: boolean
        }
        if (user_id === user.id) return

        setTypingIds((prev) => {
          const others = prev.filter((id) => id !== user_id)
          return typing ? [...others, user_id] : others
        })

        // Safety net in case the "typing: false" event never arrives.
        window.clearTimeout(typingClearTimersRef.current[user_id])
        delete typingClearTimersRef.current[user_id]
        if (typing) {
          typingClearTimersRef.current[user_id] = window.setTimeout(() => {
            setTypingIds((prev) => prev.filter((id) => id !== user_id))
            delete typingClearTimersRef.current[user_id]
          }, TYPING_SAFETY_CLEAR_MS)
        }
      })
      .subscribe((status) => {
        subscribedRef.current = status === 'SUBSCRIBED'
        if (status === 'SUBSCRIBED') {
          void channel.track({
            user_id: user.id,
            online_at: new Date().toISOString(),
          })
        }
      })

    return () => {
      subscribedRef.current = false
      channelRef.current = null
      void supabase.removeChannel(channel)
    }
  }, [user])

  // Clear pending timers on unmount.
  useEffect(() => {
    const timers = typingClearTimersRef.current
    return () => {
      window.clearTimeout(typingTimeoutRef.current ?? undefined)
      Object.values(timers).forEach((timer) => window.clearTimeout(timer))
    }
  }, [])

  const sendTyping = useCallback(() => {
    const channel = channelRef.current
    if (!channel || !subscribedRef.current || !user) return

    const now = Date.now()
    if (now - lastTypingSentRef.current >= TYPING_THROTTLE_MS) {
      lastTypingSentRef.current = now
      void channel.send({
        type: 'broadcast',
        event: 'typing',
        payload: { user_id: user.id, typing: true },
      })
    }

    window.clearTimeout(typingTimeoutRef.current ?? undefined)
    typingTimeoutRef.current = window.setTimeout(() => {
      lastTypingSentRef.current = 0
      void channel.send({
        type: 'broadcast',
        event: 'typing',
        payload: { user_id: user.id, typing: false },
      })
    }, TYPING_IDLE_MS)
  }, [user])

  const sendMessage = useCallback(
    async (text: string) => {
      if (!user) return
      const content = text.trim()
      if (!content) return

      // Stop the typing indicator as soon as the message is sent.
      window.clearTimeout(typingTimeoutRef.current ?? undefined)
      typingTimeoutRef.current = null
      lastTypingSentRef.current = 0
      if (subscribedRef.current) {
        void channelRef.current?.send({
          type: 'broadcast',
          event: 'typing',
          payload: { user_id: user.id, typing: false },
        })
      }

      const { data, error } = await supabase
        .from('messages')
        .insert({ sender_id: user.id, content })
        .select()
        .single()
      if (error) throw error

      setMessages((prev) =>
        prev.some((m) => m.id === data.id) ? prev : [...prev, data as MessageRow],
      )
    },
    [user],
  )

  const sortedMessages = useMemo(
    () =>
      [...messages].sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [messages],
  )

  return {
    loading,
    messages: sortedMessages,
    profiles,
    onlineIds,
    typingIds,
    sendMessage,
    sendTyping,
  }
}
