import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Camera, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { Profile } from '../hooks/useChatRoom'
import Avatar from './Avatar'

type ProfileDialogProps = {
  user: User
  profile: Profile | undefined
  onClose: () => void
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024

export default function ProfileDialog({ user, profile, onClose }: ProfileDialogProps) {
  const fallbackName = user.email?.split('@')[0] ?? 'You'
  const [displayName, setDisplayName] = useState(profile?.display_name ?? fallbackName)
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null
    setError('')
    if (selected && selected.size > MAX_AVATAR_BYTES) {
      setError('Image must be 5 MB or smaller')
      return
    }
    if (selected && !selected.type.startsWith('image/')) {
      setError('Please choose an image file')
      return
    }
    setFile(selected)
  }

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      let avatarUrl: string | undefined
      if (file) {
        const path = `${user.id}/avatar`
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(path, file, { upsert: true, contentType: file.type })
        if (uploadError) throw uploadError
        const { data } = supabase.storage.from('avatars').getPublicUrl(path)
        // Version the URL so browsers don't show a cached old picture.
        avatarUrl = `${data.publicUrl}?v=${Date.now()}`
      }

      const updates: { display_name: string; avatar_url?: string } = {
        display_name: displayName.trim() || fallbackName,
      }
      if (avatarUrl) updates.avatar_url = avatarUrl

      const { error: updateError } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id)
      if (updateError) throw updateError

      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Your profile</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 flex justify-center">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="group relative rounded-full"
            aria-label="Choose profile picture"
          >
            <Avatar
              name={displayName}
              src={previewUrl ?? profile?.avatar_url}
              size="lg"
            />
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition group-hover:opacity-100">
              <Camera className="h-6 w-6 text-white" />
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="display-name">
          Display name
        </label>
        <input
          id="display-name"
          type="text"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={40}
          className="mb-4 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 outline-none focus:border-blue-500"
        />

        {error && <p className="mb-3 text-sm text-red-500">{error}</p>}

        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg border border-gray-300 py-2 font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={() => void handleSave()}
            disabled={saving}
            className="flex-1 rounded-lg bg-blue-600 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}
