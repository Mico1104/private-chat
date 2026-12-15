import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import {
  compressImage,
  deleteChatMedia,
  MAX_MEDIA_BYTES,
  uploadChatMedia,
  mediaTypeForFile,
} from '../lib/media'

export type VaultKind = 'note' | 'image' | 'video' | 'audio'

export type VaultItem = {
  id: string
  sender_id: string
  recipient_id: string | null
  title: string
  body: string | null
  kind: VaultKind
  media_path: string | null
  media_mime: string | null
  media_duration_ms: number | null
  trigger_label: string | null
  unlock_at: string | null
  unlocked_at: string | null
  unlocked_by: string | null
  created_at: string
}

export type NewVaultItem = {
  title: string
  body?: string
  kind: VaultKind
  file?: File | null
  durationMs?: number | null
  triggerLabel?: string | null
  unlockAt?: string | null
  recipientId?: string | null
  onProgress?: (percent: number) => void
}

export function useVault(user: User | null) {
  const [items, setItems] = useState<VaultItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    let cancelled = false

    const load = async () => {
      const { data, error } = await supabase
        .from('vault_items')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200)

      if (cancelled) return
      if (error) console.error('Could not load the vault:', error)
      if (data) setItems(data as VaultItem[])
      setLoading(false)
    }

    void load()

    const channel = supabase
      .channel(`vault-room-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'vault_items' },
        (payload) => {
          const row = payload.new as VaultItem
          setItems((prev) =>
            prev.some((item) => item.id === row.id) ? prev : [row, ...prev],
          )
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'vault_items' },
        (payload) => {
          const row = payload.new as VaultItem
          setItems((prev) => prev.map((item) => (item.id === row.id ? row : item)))
        },
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'vault_items' },
        (payload) => {
          const id = (payload.old as { id?: string }).id
          if (!id) return
          setItems((prev) => prev.filter((item) => item.id !== id))
        },
      )
      .subscribe()

    return () => {
      cancelled = true
      void supabase.removeChannel(channel)
    }
  }, [user])

  const createItem = useCallback(
    async (input: NewVaultItem) => {
      if (!user) throw new Error('You need to be signed in')

      const title = input.title.trim()
      if (!title) throw new Error('Give your note a title')

      let mediaPath: string | null = null
      let mediaMime: string | null = null

      if (input.kind !== 'note') {
        if (!input.file) throw new Error('Choose a photo, video or voice note first')
        const payload =
          input.kind === 'image'
            ? await compressImage(input.file, { maxDimension: 1600 })
            : input.file
        if (payload.size > MAX_MEDIA_BYTES) throw new Error('File must be 50 MB or smaller')
        mediaPath = await uploadChatMedia(user.id, payload, input.onProgress)
        mediaMime = mediaTypeForFile(payload)
      }

      const body = input.body?.trim() || null
      if (input.kind === 'note' && !body) {
        throw new Error('Write something for your partner to read')
      }

      const { data, error } = await supabase
        .from('vault_items')
        .insert({
          sender_id: user.id,
          recipient_id: input.recipientId ?? null,
          title,
          body,
          kind: input.kind,
          media_path: mediaPath,
          media_mime: mediaMime,
          media_duration_ms: input.durationMs ? Math.round(input.durationMs) : null,
          trigger_label: input.triggerLabel?.trim() || null,
          unlock_at: input.unlockAt || null,
        })
        .select()
        .single()

      if (error) {
        if (mediaPath) await deleteChatMedia(mediaPath).catch(() => {})
        throw error
      }

      const item = data as VaultItem
      setItems((prev) => [item, ...prev.filter((row) => row.id !== item.id)])
      return item
    },
    [user],
  )

  const unlockItem = useCallback(
    async (id: string) => {
      if (!user) return false
      const { data, error } = await supabase.rpc('unlock_vault_item', { p_id: id })
      if (error) throw error
      if (data === true) {
        setItems((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  unlocked_at: new Date().toISOString(),
                  unlocked_by: user.id,
                }
              : item,
          ),
        )
      }
      return data === true
    },
    [user],
  )

  const deleteItem = useCallback(
    async (item: VaultItem) => {
      if (!user || item.sender_id !== user.id) return
      if (item.media_path) {
        await deleteChatMedia(item.media_path).catch((err) => {
          console.error('Could not delete vault media:', err)
        })
      }
      const { error } = await supabase.from('vault_items').delete().eq('id', item.id)
      if (error) throw error
      setItems((prev) => prev.filter((row) => row.id !== item.id))
    },
    [user],
  )

  return { items, loading, createItem, unlockItem, deleteItem }
}
