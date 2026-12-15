import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  Clock,
  Image as ImageIcon,
  Lock,
  Mic,
  Plus,
  StickyNote,
  Trash2,
  Unlock,
  Video,
  X,
} from 'lucide-react'
import { useVault, type VaultItem, type VaultKind } from '../hooks/useVault'
import type { Profile } from '../hooks/useChatRoom'
import { useSignedUrl } from '../hooks/useSignedUrl'
import AudioPlayer from './AudioPlayer'
import VoiceRecorder from './VoiceRecorder'
import { partnerPronouns, thirdPerson } from '../lib/pronouns'
import {
  formatCountdown,
  formatUnlockDate,
  triggerText,
  VAULT_TRIGGERS,
} from '../lib/vault'

type VaultPanelProps = {
  user: User
  profiles: Record<string, Profile>
  partnerId: string | null
}

const KINDS: { key: VaultKind; label: string; icon: typeof StickyNote }[] = [
  { key: 'note', label: 'Note', icon: StickyNote },
  { key: 'image', label: 'Photo', icon: ImageIcon },
  { key: 'audio', label: 'Voice', icon: Mic },
  { key: 'video', label: 'Video', icon: Video },
]

function nameOf(profile: Profile | undefined, fallback = 'your person') {
  return profile?.display_name ?? profile?.email ?? fallback
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function tomorrowEvening() {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  date.setHours(20, 0, 0, 0)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T20:00`
}

export default function VaultPanel({ user, profiles, partnerId }: VaultPanelProps) {
  const { items, loading, createItem, unlockItem, deleteItem } = useVault(user)
  const [composing, setComposing] = useState(false)
  const [kind, setKind] = useState<VaultKind>('note')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [durationMs, setDurationMs] = useState<number | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [mode, setMode] = useState<'trigger' | 'date'>('trigger')
  const [trigger, setTrigger] = useState<string>(VAULT_TRIGGERS[0])
  const [customTrigger, setCustomTrigger] = useState('')
  const [unlockAt, setUnlockAt] = useState(tomorrowEvening)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [unlocking, setUnlocking] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewUrlRef = useRef<string | null>(null)

  const partnerName = nameOf(partnerId ? profiles[partnerId] : undefined, 'your person')
  const pronouns = partnerPronouns(
    profiles[user.id]?.gender,
    partnerId ? profiles[partnerId]?.gender : null,
  )

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    }
  }, [])

  // Date-based notes open themselves the moment their time arrives.
  useEffect(() => {
    const due = items.find(
      (item) =>
        item.sender_id !== user.id &&
        !item.unlocked_at &&
        !item.trigger_label &&
        item.unlock_at !== null &&
        new Date(item.unlock_at).getTime() <= now,
    )
    if (!due) return
    void unlockItem(due.id).catch((err) => {
      console.error('Could not open a vault item:', err)
    })
  }, [items, user.id, now, unlockItem])

  const clearFile = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    previewUrlRef.current = null
    setPreviewUrl(null)
    setFile(null)
    setDurationMs(null)
  }

  const resetForm = () => {
    clearFile()
    setTitle('')
    setBody('')
    setKind('note')
    setMode('trigger')
    setTrigger(VAULT_TRIGGERS[0])
    setCustomTrigger('')
    setUnlockAt(tomorrowEvening())
    setError('')
    setComposing(false)
  }

  const chooseKind = (next: VaultKind) => {
    setKind(next)
    clearFile()
    setError('')
  }

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null
    event.target.value = ''
    if (!selected) return
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    const url = URL.createObjectURL(selected)
    previewUrlRef.current = url
    setPreviewUrl(url)
    setFile(selected)
    setDurationMs(null)
    setError('')
  }

  const handleRecorded = (recorded: File, lengthMs: number) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    const url = URL.createObjectURL(recorded)
    previewUrlRef.current = url
    setPreviewUrl(url)
    setFile(recorded)
    setDurationMs(lengthMs)
  }

  const handleSeal = async () => {
    setError('')
    setSaving(true)
    setProgress(kind === 'note' ? null : 0)
    try {
      if (kind === 'note' && !body.trim()) {
        throw new Error(`Write something for ${pronouns.object} to read`)
      }

      let triggerLabel: string | null = null
      let unlockAtIso: string | null = null

      if (mode === 'trigger') {
        triggerLabel =
          trigger === 'custom' ? customTrigger.trim() : trigger.trim()
        if (!triggerLabel) throw new Error('Describe when this should open')
      } else {
        const time = new Date(unlockAt).getTime()
        if (!Number.isFinite(time)) throw new Error('Choose a date and time')
        if (time <= now) throw new Error('Pick a time in the future')
        unlockAtIso = new Date(unlockAt).toISOString()
      }

      await createItem({
        title,
        body,
        kind,
        file,
        durationMs,
        triggerLabel,
        unlockAt: unlockAtIso,
        recipientId: partnerId,
        onProgress: setProgress,
      })

      resetForm()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not seal your note')
    } finally {
      setSaving(false)
      setProgress(null)
    }
  }

  const handleUnlock = async (item: VaultItem) => {
    setError('')
    setUnlocking(item.id)
    try {
      const opened = await unlockItem(item.id)
      if (!opened) setError('That note is not ready yet')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open the note')
    } finally {
      setUnlocking(null)
    }
  }

  const handleDelete = async (item: VaultItem) => {
    setError('')
    try {
      await deleteItem(item)
      setConfirmDelete(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the note')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-ink">Vault & love notes</h3>
          <p className="text-xs text-muted">
            Sealed surprises that open on a date, or whenever {partnerName} needs one.
          </p>
        </div>
        {!composing && (
          <button
            onClick={() => {
              setComposing(true)
              setError('')
            }}
            className="flex shrink-0 items-center gap-1 rounded-full bg-bubble px-3 py-1.5 text-sm font-medium text-ink hover:bg-rose"
          >
            <Plus className="h-4 w-4" />
            New
          </button>
        )}
      </div>

      {error && (
        <p className="rounded-lg border border-love-700 bg-love-900/30 px-3 py-2 text-sm text-rose">
          {error}
        </p>
      )}

      {composing && (
        <div className="space-y-3 rounded-xl border border-line bg-surface p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-ink">Seal something for {partnerName}</p>
            <button
              onClick={resetForm}
              className="text-muted hover:text-ink"
              aria-label="Close composer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1">
            {KINDS.map((option) => {
              const Icon = option.icon
              const active = kind === option.key
              return (
                <button
                  key={option.key}
                  onClick={() => chooseKind(option.key)}
                  className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[11px] ${
                    active
                      ? 'border-love-600 bg-love-600/20 text-love-200'
                      : 'border-line text-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {option.label}
                </button>
              )
            })}
          </div>

          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="A title, like “For a bad day”"
            maxLength={80}
            className="w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink outline-none focus:border-rose"
          />

          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={
              kind === 'note'
                ? `Write the note ${pronouns.subject} will find here…`
                : 'Add a caption (optional)…'
            }
            rows={kind === 'note' ? 4 : 2}
            maxLength={4000}
            className="w-full resize-none rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink outline-none focus:border-rose"
          />

          {(kind === 'image' || kind === 'video') && (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept={kind === 'image' ? 'image/*' : 'video/*'}
                className="hidden"
                onChange={handleFile}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-lg border border-dashed border-line px-3 py-2 text-xs text-muted hover:border-rose hover:text-rose"
              >
                {file
                  ? `Selected: ${file.name}`
                  : kind === 'image'
                    ? 'Choose a photo'
                    : 'Choose a video'}
              </button>
              {previewUrl && kind === 'image' && (
                <img
                  src={previewUrl}
                  alt="Vault photo preview"
                  className="mt-2 h-28 w-full rounded-lg object-cover"
                />
              )}
              {previewUrl && kind === 'video' && (
                <video
                  src={previewUrl}
                  muted
                  preload="metadata"
                  className="mt-2 h-28 w-full rounded-lg bg-black object-cover"
                />
              )}
            </div>
          )}

          {kind === 'audio' && (
            <div className="flex items-center gap-3 rounded-lg border border-line bg-app p-2">
              <VoiceRecorder
                onRecorded={handleRecorded}
                onError={setError}
                disabled={saving}
              />
              <p className="text-xs text-muted">
                {file
                  ? 'Voice note ready to seal.'
                  : `Record a voice note for ${pronouns.object}.`}
              </p>
            </div>
          )}

          <div className="space-y-2 rounded-lg border border-line bg-app/60 p-2">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
              When should it open?
            </p>
            <div className="flex gap-1 rounded-lg bg-surface p-1">
              <button
                onClick={() => setMode('trigger')}
                className={`flex-1 rounded-md px-2 py-1 text-xs ${
                  mode === 'trigger'
                    ? 'bg-love-600/25 text-love-200'
                    : 'text-muted hover:text-ink'
                }`}
              >
                When {pronouns.subject} {thirdPerson(pronouns, 'tap')}
              </button>
              <button
                onClick={() => setMode('date')}
                className={`flex-1 rounded-md px-2 py-1 text-xs ${
                  mode === 'date'
                    ? 'bg-love-600/25 text-love-200'
                    : 'text-muted hover:text-ink'
                }`}
              >
                At a date & time
              </button>
            </div>

            {mode === 'trigger' ? (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1">
                  {VAULT_TRIGGERS.map((label) => (
                    <button
                      key={label}
                      onClick={() => setTrigger(label)}
                      className={`rounded-full border px-2 py-1 text-[11px] ${
                        trigger === label
                          ? 'border-love-600 bg-love-600/20 text-love-200'
                          : 'border-line text-muted hover:text-ink'
                      }`}
                    >
                      Open when {label}
                    </button>
                  ))}
                  <button
                    onClick={() => setTrigger('custom')}
                    className={`rounded-full border px-2 py-1 text-[11px] ${
                      trigger === 'custom'
                        ? 'border-love-600 bg-love-600/20 text-love-200'
                        : 'border-line text-muted hover:text-ink'
                    }`}
                  >
                    Something else…
                  </button>
                </div>
                {trigger === 'custom' && (
                  <input
                    type="text"
                    value={customTrigger}
                    onChange={(event) => setCustomTrigger(event.target.value)}
                    placeholder="…you need a reminder that you are loved"
                    maxLength={80}
                    className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-rose"
                  />
                )}
              </div>
            ) : (
              <input
                type="datetime-local"
                value={unlockAt}
                onChange={(event) => setUnlockAt(event.target.value)}
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-rose"
              />
            )}
          </div>

          <button
            onClick={() => void handleSeal()}
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-bubble py-2 text-sm font-medium text-ink hover:bg-rose disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {saving
              ? `Sealing${progress !== null ? ` ${progress}%` : ''}…`
              : 'Seal it in the vault'}
          </button>
        </div>
      )}

      {loading && <p className="py-6 text-center text-sm text-muted">Opening the vault…</p>}

      {!loading && items.length === 0 && !composing && (
        <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center">
          <Lock className="mx-auto h-6 w-6 text-muted" />
          <p className="mt-2 text-sm text-ink">The vault is empty.</p>
          <p className="mt-1 text-xs text-muted">
            Leave a note for a hard day, a voice note for a lonely night, or a photo
            that opens on an anniversary.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {items.map((item) => {
          const mine = item.sender_id === user.id
          const unlocked = Boolean(item.unlocked_at)
          const timeReady =
            item.unlock_at !== null && new Date(item.unlock_at).getTime() <= now
          const openedBy = item.unlocked_by ? profiles[item.unlocked_by] : undefined

          return (
            <div
              key={item.id}
              className={`rounded-xl border p-3 ${
                unlocked
                  ? 'border-love-700/60 bg-love-900/20'
                  : 'border-line bg-surface'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {mine || unlocked ? item.title : 'A sealed note'}
                  </p>
                  <p className="text-[11px] text-muted">
                    {mine ? `From you for ${partnerName}` : `From ${nameOf(profiles[item.sender_id])}`}
                    {' · '}
                    {new Date(item.created_at).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    unlocked
                      ? 'bg-love-600/25 text-love-200'
                      : 'bg-line/60 text-muted'
                  }`}
                >
                  {unlocked ? 'Opened' : mine ? 'Sealed' : 'Locked'}
                </span>
              </div>

              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
                {item.trigger_label ? (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    {triggerText(item.trigger_label)}
                  </>
                ) : (
                  <>
                    <Clock className="h-3.5 w-3.5" />
                    {item.unlock_at
                      ? `${formatUnlockDate(item.unlock_at)}${
                          unlocked ? '' : ` · ${formatCountdown(item.unlock_at, now)}`
                        }`
                      : 'No date set'}
                  </>
                )}
              </div>

              {unlocked ? (
                <div className="mt-3 space-y-2">
                  {item.body && (
                    <p className="whitespace-pre-wrap break-words text-sm text-ink">
                      {item.body}
                    </p>
                  )}
                  {item.media_path && <VaultMedia item={item} />}
                  {!mine && openedBy && (
                    <p className="text-[10px] text-muted">
                      Opened by {nameOf(openedBy)} on{' '}
                      {new Date(item.unlocked_at!).toLocaleString([], {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                  )}
                </div>
              ) : mine ? (
                <div className="mt-3 space-y-2">
                  {item.body && (
                    <p className="whitespace-pre-wrap break-words text-sm text-ink/80">
                      {item.body}
                    </p>
                  )}
                  {item.media_path && <VaultMedia item={item} />}
                  <p className="text-[10px] text-muted">
                    Only you can see this until it opens.
                  </p>
                </div>
              ) : (
                <div className="mt-3">
                  {item.trigger_label ? (
                    <button
                      onClick={() => void handleUnlock(item)}
                      disabled={unlocking === item.id}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-love-600 bg-love-600/15 px-3 py-2 text-sm font-medium text-love-200 hover:bg-love-600/25 disabled:opacity-60"
                    >
                      <Unlock className="h-4 w-4" />
                      {unlocking === item.id
                        ? 'Opening…'
                        : triggerText(item.trigger_label)}
                    </button>
                  ) : (
                    <button
                      onClick={() => void handleUnlock(item)}
                      disabled={!timeReady || unlocking === item.id}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-muted disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Lock className="h-4 w-4" />
                      {timeReady
                        ? unlocking === item.id
                          ? 'Opening…'
                          : 'Open now'
                        : `Unlocks in ${item.unlock_at ? formatCountdown(item.unlock_at, now) : '…'}`}
                    </button>
                  )}
                </div>
              )}

              {mine && (
                <div className="mt-2 flex justify-end">
                  {confirmDelete === item.id ? (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted">Delete for both?</span>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        className="rounded-md px-2 py-1 text-muted hover:bg-line/60 hover:text-ink"
                      >
                        Keep
                      </button>
                      <button
                        onClick={() => void handleDelete(item)}
                        className="rounded-md bg-love-700 px-2 py-1 text-ink hover:bg-love-600"
                      >
                        Delete
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDelete(item.id)}
                      className="flex items-center gap-1 text-[11px] text-muted hover:text-rose"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function VaultMedia({ item }: { item: VaultItem }) {
  const { url, failed } = useSignedUrl(item.media_path)
  const [expanded, setExpanded] = useState(false)

  if (failed) {
    return (
      <p className="rounded-lg border border-line bg-app px-3 py-2 text-xs text-muted">
        Could not load this memory. Try reopening the vault.
      </p>
    )
  }
  if (!url) {
    return <p className="text-xs text-muted">Loading memory…</p>
  }

  if (item.kind === 'audio') {
    return <AudioPlayer src={url} durationMs={item.media_duration_ms} tone="theirs" />
  }

  if (item.kind === 'video') {
    return (
      <video
        src={url}
        controls
        playsInline
        className="max-h-72 w-full rounded-lg bg-black"
      />
    )
  }

  return (
    <>
      <img
        src={url}
        alt={item.title}
        onClick={() => setExpanded(true)}
        className="max-h-72 w-full cursor-pointer rounded-lg object-cover"
      />
      {expanded && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-ink-950/95 p-4"
          onClick={() => setExpanded(false)}
        >
          <button
            className="absolute right-4 top-4 rounded-full p-2 text-ink/80 hover:bg-white/10 hover:text-ink"
            aria-label="Close photo"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={url}
            alt={item.title}
            className="max-h-full max-w-full object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </>
  )
}
