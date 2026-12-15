import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Camera, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { compressImage } from '../lib/media'
import type { Gender } from '../lib/pronouns'
import type { Profile } from '../hooks/useChatRoom'
import Avatar from './Avatar'

type ProfileDialogProps = {
  user: User
  profile: Profile | undefined
  onClose: () => void
  onSaved?: (updates: {
    display_name: string
    avatar_url?: string
    gender?: Gender
  }) => void
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024

export default function ProfileDialog({
  user,
  profile,
  onClose,
  onSaved,
}: ProfileDialogProps) {
  const fallbackName = user.email?.split('@')[0] ?? 'You'
  const [displayName, setDisplayName] = useState(profile?.display_name ?? fallbackName)
  const [gender, setGender] = useState<Gender | null>(() => {
    if (profile?.gender) return profile.gender
    const metadataGender = user.user_metadata?.gender
    return metadataGender === 'male' || metadataGender === 'female'
      ? metadataGender
      : null
  })
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewUrlRef = useRef<string | null>(null)

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    }
  }, [])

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
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    const url = selected ? URL.createObjectURL(selected) : null
    previewUrlRef.current = url
    setPreviewUrl(url)
    setFile(selected)
  }

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      let avatarUrl: string | undefined
      if (file) {
        // Resize before uploading: a full camera photo as an avatar makes every
        // chat load it slowly.
        const avatar = await compressImage(file, { maxDimension: 512, quality: 0.85 })
        const path = `${user.id}/avatar`
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(path, avatar, {
            upsert: true,
            contentType: avatar.type.split(';')[0] || 'image/jpeg',
          })
        if (uploadError) throw uploadError
        const { data } = supabase.storage.from('avatars').getPublicUrl(path)
        // Version the URL so browsers don't show a cached old picture.
        avatarUrl = `${data.publicUrl}?v=${Date.now()}`
      }

      const updates: { display_name: string; avatar_url?: string; gender?: Gender } = {
        display_name: displayName.trim() || fallbackName,
      }
      if (avatarUrl) updates.avatar_url = avatarUrl
      if (gender) updates.gender = gender

      const { error: updateError } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id)
      if (updateError) throw updateError

      onSaved?.(updates)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">Your profile</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-muted hover:bg-line hover:text-ink"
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
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 transition group-hover:opacity-100">
              <Camera className="h-6 w-6 text-ink" />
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

        <label className="mb-1 block text-sm font-medium text-muted" htmlFor="display-name">
          Display name
        </label>
        <input
          id="display-name"
          type="text"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={40}
          className="mb-4 w-full rounded-lg border border-line bg-app px-3 py-2 text-ink outline-none focus:border-rose"
        />

        <p className="mb-1 text-sm font-medium text-muted">I am</p>
        <div className="mb-1 grid grid-cols-2 gap-2">
          {(['male', 'female'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setGender(option)}
              className={`rounded-lg border py-2 text-sm font-medium transition ${
                gender === option
                  ? 'border-love-600 bg-love-600/20 text-love-200'
                  : 'border-line text-muted hover:border-love-700 hover:text-ink'
              }`}
            >
              {option === 'male' ? 'Male' : 'Female'}
            </button>
          ))}
        </div>
        <p className="mb-4 text-xs text-muted">
          This helps the app use the right words for your partner.
        </p>

        {error && <p className="mb-3 text-sm text-rose">{error}</p>}

        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg border border-line py-2 font-medium text-muted hover:bg-line"
          >
            Cancel
          </button>
          <button
            onClick={() => void handleSave()}
            disabled={saving}
            className="flex-1 rounded-lg bg-bubble py-2 font-medium text-ink hover:bg-rose disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}
