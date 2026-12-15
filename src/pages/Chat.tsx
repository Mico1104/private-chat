import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  Check,
  CheckCheck,
  EyeOff,
  Gamepad2,
  Heart,
  Lock,
  LogOut,
  Paperclip,
  Reply,
  Send,
  Smile,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import Avatar from '../components/Avatar'
import CoupleHub, { type HubTab } from '../components/CoupleHub'
import MessageMedia from '../components/MessageMedia'
import ProfileDialog from '../components/ProfileDialog'
import VoiceRecorder from '../components/VoiceRecorder'
import { MAX_MEDIA_BYTES, mediaKindForFile } from '../lib/media'
import { partnerPronouns, thirdPerson } from '../lib/pronouns'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../store'
import { useChatRoom, type MessageRow, type Profile } from '../hooks/useChatRoom'

const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '🔥', '👍']

const MOODS = [
  { key: 'missing_you', label: 'Missing you', emoji: '💗' },
  { key: 'busy_work', label: 'Busy at work', emoji: '💼' },
  { key: 'hungry', label: 'Hungry', emoji: '🍜' },
  { key: 'sleepy', label: 'Sleepy', emoji: '😴' },
  { key: 'happy', label: 'Happy', emoji: '☀️' },
  { key: 'thinking', label: 'Thinking of you', emoji: '💭' },
] as const

function moodOf(key: string | null | undefined) {
  return MOODS.find((mood) => mood.key === key)
}

type Attachment = {
  file: File
  previewUrl: string
  viewOnce: boolean
}

function nameOf(profile: Profile | undefined, fallback = 'Unknown') {
  return profile?.display_name ?? profile?.email ?? fallback
}

function lastSeen(value: string | undefined) {
  if (!value) return 'a while ago'
  const diff = Date.now() - new Date(value).getTime()
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return new Date(value).toLocaleDateString()
}

function typingLabel(names: string[]) {
  if (names.length === 0) return ''
  if (names.length === 1) return `${names[0]} is typing…`
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`
  return 'Several people are typing…'
}

function previewOf(message: MessageRow | undefined) {
  if (!message) return 'Original message'
  if (message.kind === 'audio') return '🎤 Voice note'
  if (message.kind === 'image') {
    return message.view_once ? '👁️ View-once photo' : '📷 Photo'
  }
  if (message.kind === 'video') return '🎬 Video'
  return message.content
}

export default function Chat() {
  const user = useAuthStore((state) => state.user)
  const {
    loading,
    messages,
    profiles,
    reads,
    reactions,
    onlineIds,
    typingIds,
    sendMessage,
    sendTyping,
    sendNudge,
    lastNudge,
    toggleReaction,
    sendMediaMessage,
    markViewOnceOpened,
    deleteMessage,
    updateLocalProfile,
  } = useChatRoom(user)

  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)
  const [hubTab, setHubTab] = useState<HubTab | null>(null)
  const [replyTo, setReplyTo] = useState<MessageRow | null>(null)
  const [pickerFor, setPickerFor] = useState<string | null>(null)
  const [attachment, setAttachment] = useState<Attachment | null>(null)
  const [sendingMedia, setSendingMedia] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [recordingVoice, setRecordingVoice] = useState(false)
  const [moodPickerOpen, setMoodPickerOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<MessageRow | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const bottomRef = useRef<HTMLDivElement>(null)
  const longPressTimer = useRef<number | null>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const attachmentUrlRef = useRef<string | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, typingIds.length])

  // Release the attachment preview URL when the chat unmounts.
  useEffect(() => {
    return () => {
      if (attachmentUrlRef.current) URL.revokeObjectURL(attachmentUrlRef.current)
    }
  }, [])

  const participants = useMemo(
    () =>
      Object.values(profiles).sort((a, b) => {
        if (a.id === user?.id) return -1
        if (b.id === user?.id) return 1
        return nameOf(a).localeCompare(nameOf(b))
      }),
    [profiles, user],
  )

  const reactionSummary = useMemo(() => {
    const map = new Map<string, Map<string, number>>()
    for (const reaction of reactions) {
      const perMessage = map.get(reaction.message_id) ?? new Map<string, number>()
      perMessage.set(reaction.emoji, (perMessage.get(reaction.emoji) ?? 0) + 1)
      map.set(reaction.message_id, perMessage)
    }
    return map
  }, [reactions])

  const clearAttachment = () => {
    if (attachmentUrlRef.current) URL.revokeObjectURL(attachmentUrlRef.current)
    attachmentUrlRef.current = null
    setAttachment(null)
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')

    const kind = mediaKindForFile(file)
    if (kind !== 'image' && kind !== 'video') {
      setError('Choose a photo or a video')
      return
    }
    if (file.size > MAX_MEDIA_BYTES) {
      setError('File must be 50 MB or smaller')
      return
    }

    if (attachmentUrlRef.current) URL.revokeObjectURL(attachmentUrlRef.current)
    const previewUrl = URL.createObjectURL(file)
    attachmentUrlRef.current = previewUrl
    setAttachment({ file, previewUrl, viewOnce: false })
  }

  const handleSend = async () => {
    setError('')

    if (attachment) {
      setSendingMedia(true)
      setUploadProgress(0)
      try {
        await sendMediaMessage(attachment.file, {
          viewOnce: attachment.viewOnce,
          replyToId: replyTo?.id ?? null,
          onProgress: setUploadProgress,
        })
        setReplyTo(null)
        clearAttachment()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not send attachment')
      } finally {
        setSendingMedia(false)
        setUploadProgress(null)
      }
      return
    }

    const text = draft.trim()
    if (!text) return
    setDraft('')
    const replyId = replyTo?.id ?? null
    setReplyTo(null)
    try {
      await sendMessage(text, replyId)
    } catch (err) {
      setDraft(text)
      setError(err instanceof Error ? err.message : 'Could not send message')
    }
  }

  const handleVoiceRecorded = async (file: File, durationMs: number) => {
    setError('')
    setSendingMedia(true)
    setUploadProgress(0)
    try {
      await sendMediaMessage(file, {
        durationMs,
        replyToId: replyTo?.id ?? null,
        onProgress: setUploadProgress,
      })
      setReplyTo(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send voice note')
    } finally {
      setSendingMedia(false)
      setUploadProgress(null)
    }
  }

  const handleSetMood = async (mood: string | null) => {
    if (!user) return
    setMoodPickerOpen(false)
    const mood_updated_at = new Date().toISOString()
    updateLocalProfile(user.id, { mood, mood_updated_at })
    const { error: moodError } = await supabase
      .from('profiles')
      .update({ mood, mood_updated_at })
      .eq('id', user.id)
    if (moodError) setError('Could not update your mood')
  }

  const handleLogout = () => {
    void supabase.auth.signOut()
  }

  const handleDeleteMessage = async () => {
    if (!confirmDelete) return
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteMessage(confirmDelete)
      setConfirmDelete(null)
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Could not delete this message',
      )
    } finally {
      setDeleting(false)
    }
  }

  const clearLongPress = () => {
    if (longPressTimer.current) {
      window.clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }

  const currentProfile = user ? profiles[user.id] : undefined
  const partner = participants.find((profile) => profile.id !== user?.id)
  const partnerId = partner?.id ?? null
  const pronouns = partnerPronouns(currentProfile?.gender, partner?.gender)
  const onlineCount = onlineIds.length
  const typingNames = typingIds.map((id) => nameOf(profiles[id], 'Someone'))
  const canSend = Boolean(attachment) || Boolean(draft.trim())
  const showRecorder = recordingVoice || (!canSend && !sendingMedia)
  const attachmentKind = attachment ? mediaKindForFile(attachment.file) : null

  return (
    <div className="flex h-dvh overflow-hidden bg-app text-ink">
      {/* Sidebar */}
      <aside className="hidden w-72 flex-col border-r border-line bg-surface md:flex">
        <div className="flex items-center gap-2 border-b border-line px-4 py-4">
          <Users className="h-5 w-5 text-rose" />
          <h2 className="font-semibold text-ink">Participants</h2>
        </div>
        <ul className="flex-1 space-y-1 overflow-y-auto p-2">
          {participants.length === 0 && (
            <li className="px-3 py-2 text-sm text-muted">Nobody here yet.</li>
          )}
          {participants.map((profile) => {
            const online = onlineIds.includes(profile.id)
            return (
              <li
                key={profile.id}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink hover:bg-line/50"
              >
                <Avatar
                  name={nameOf(profile)}
                  src={profile.avatar_url}
                  online={online}
                  showStatus
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{nameOf(profile)}</span>
                  <span className="block truncate text-xs text-muted">
                    {online ? 'Online' : `Last seen ${lastSeen(profile.last_seen_at)}`}
                  </span>
                </span>
                {profile.id === user?.id && (
                  <span className="shrink-0 rounded-full bg-gold/15 px-2 py-0.5 text-xs text-gold">
                    You
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </aside>

      {/* Main chat area */}
      <main className="flex min-h-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between border-b border-line bg-surface px-4 py-3">
          <button
            onClick={() => setProfileOpen(true)}
            className="flex min-w-0 items-center gap-3 rounded-lg px-1 py-1 text-left hover:bg-line/40"
            title="Edit your profile"
          >
            <Avatar
              name={nameOf(currentProfile, user?.email ?? undefined)}
              src={currentProfile?.avatar_url}
              online
              showStatus
            />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-ink">Private Chat</span>
              <span className="block truncate text-xs text-muted">
                {onlineCount} online · {nameOf(currentProfile, user?.email ?? '')}
              </span>
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-1">
            <button
              onClick={() => setHubTab('vault')}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-line hover:text-ink"
              title="Vault & love notes"
              aria-label="Vault & love notes"
            >
              <Lock className="h-4 w-4" />
              <span className="hidden md:inline">Vault</span>
            </button>
            <button
              onClick={() => setHubTab('daily')}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-line hover:text-ink"
              title="Daily question"
              aria-label="Daily question"
            >
              <Sparkles className="h-4 w-4" />
              <span className="hidden md:inline">Daily</span>
            </button>
            <button
              onClick={() => setHubTab('games')}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-line hover:text-ink"
              title="Play together"
              aria-label="Play together"
            >
              <Gamepad2 className="h-4 w-4" />
              <span className="hidden md:inline">Play</span>
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-line hover:text-ink"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {currentProfile && !currentProfile.gender && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-love-900/25 px-4 py-1.5">
            <p className="text-xs text-muted">
              Set your gender so the app knows whether to call your partner she or he.
            </p>
            <button
              onClick={() => setProfileOpen(true)}
              className="shrink-0 rounded-full border border-love-700 px-2 py-0.5 text-[11px] font-medium text-love-200 hover:bg-love-600/20"
            >
              Set gender
            </button>
          </div>
        )}

        {/* Live mood strip */}
        <div className="relative flex shrink-0 items-center gap-2 border-b border-line bg-surface/60 px-3 py-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
            {participants.every((profile) => !moodOf(profile.mood)) && (
              <span className="text-[11px] text-muted">
                Set a mood so {pronouns.subject} {thirdPerson(pronouns, 'know')} how you
                feel.
              </span>
            )}
            {participants.map((profile) => {
              const mood = moodOf(profile.mood)
              if (!mood) return null
              const isMine = profile.id === user?.id
              return (
                <span
                  key={profile.id}
                  className={`flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${
                    isMine
                      ? 'border-love-700 bg-love-600/15 text-love-200'
                      : 'border-mauve-800 bg-mauve-900/40 text-mauve-200'
                  }`}
                >
                  <span aria-hidden>{mood.emoji}</span>
                  <span className="font-medium">
                    {isMine ? 'You' : nameOf(profile).split(' ')[0]}
                  </span>
                  <span className="opacity-80">{mood.label}</span>
                </span>
              )
            })}
          </div>

          <button
            onClick={() => setMoodPickerOpen((open) => !open)}
            className="flex shrink-0 items-center gap-1 rounded-full border border-mauve-800 px-2 py-0.5 text-[11px] text-mauve-200 hover:border-love-700 hover:text-love-200"
            aria-label="Set your mood"
          >
            <Smile className="h-3.5 w-3.5" />
            {currentProfile?.mood ? moodOf(currentProfile.mood)?.emoji ?? 'Mood' : 'Mood'}
          </button>
          <button
            onClick={sendNudge}
            className="flex shrink-0 items-center gap-1 rounded-full border border-love-700 bg-love-600/20 px-2 py-0.5 text-[11px] font-medium text-love-200 hover:bg-love-600/30"
            title="Thinking of you"
          >
            <Heart className="h-3.5 w-3.5" />
            Nudge
          </button>

          {moodPickerOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setMoodPickerOpen(false)}
              />
              <div className="absolute right-2 top-full z-30 mt-1 w-60 rounded-xl border border-mauve-800 bg-surface p-2 shadow-2xl">
                <p className="px-2 pb-1 pt-0.5 text-[11px] font-medium uppercase tracking-wide text-muted">
                  How are you feeling?
                </p>
                <div className="grid grid-cols-2 gap-1">
                  {MOODS.map((mood) => (
                    <button
                      key={mood.key}
                      onClick={() => void handleSetMood(mood.key)}
                      className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-line/60 ${
                        currentProfile?.mood === mood.key
                          ? 'bg-love-600/20 text-love-200'
                          : 'text-ink'
                      }`}
                    >
                      <span aria-hidden>{mood.emoji}</span>
                      <span className="truncate">{mood.label}</span>
                    </button>
                  ))}
                </div>
                {currentProfile?.mood && (
                  <button
                    onClick={() => void handleSetMood(null)}
                    className="mt-1 w-full rounded-lg px-2 py-1.5 text-left text-xs text-muted hover:bg-line/60 hover:text-ink"
                  >
                    Clear mood
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <div
          className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4"
          onClick={() => setPickerFor(null)}
        >
          {loading && (
            <p className="mt-8 text-center text-sm text-muted">Loading messages…</p>
          )}
          {!loading && messages.length === 0 && (
            <p className="mt-8 text-center text-sm text-muted">
              No messages yet. Say hello 👋
            </p>
          )}
          {messages.map((message) => {
            const isMine = message.sender_id === user?.id
            const profile = profiles[message.sender_id]
            const original = message.reply_to_id
              ? messages.find((m) => m.id === message.reply_to_id)
              : undefined
            const seen =
              isMine &&
              reads.some((r) => r.message_id === message.id && r.user_id !== user?.id)
            const summary = [...(reactionSummary.get(message.id)?.entries() ?? [])]

            return (
              <div
                key={message.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`flex w-full items-end gap-2 ${
                    isMine ? 'justify-end' : 'justify-start'
                  }`}
                  onDoubleClick={() =>
                    setPickerFor((prev) => (prev === message.id ? null : message.id))
                  }
                  onTouchStart={(event) => {
                    const touch = event.touches[0]
                    touchStart.current = { x: touch.clientX, y: touch.clientY }
                    clearLongPress()
                    longPressTimer.current = window.setTimeout(() => {
                      setPickerFor(message.id)
                      longPressTimer.current = null
                    }, 450)
                  }}
                  onTouchMove={(event) => {
                    if (!touchStart.current) return
                    const touch = event.touches[0]
                    if (
                      Math.abs(touch.clientX - touchStart.current.x) > 10 ||
                      Math.abs(touch.clientY - touchStart.current.y) > 10
                    ) {
                      clearLongPress()
                    }
                  }}
                  onTouchEnd={(event) => {
                    clearLongPress()
                    if (!touchStart.current) return
                    const dx = event.changedTouches[0].clientX - touchStart.current.x
                    const dy = Math.abs(
                      event.changedTouches[0].clientY - touchStart.current.y,
                    )
                    if (dx > 60 && dy < 40) {
                      setReplyTo(message)
                      setPickerFor(null)
                    }
                    touchStart.current = null
                  }}
                >
                  {!isMine && (
                    <Avatar name={nameOf(profile)} src={profile?.avatar_url} size="sm" />
                  )}

                  <div className="relative max-w-[75%]">
                    <div
                      className={`rounded-2xl px-3 py-2 ${
                        isMine
                          ? 'rounded-br-sm bg-bubble text-ink'
                          : 'rounded-bl-sm bg-line text-ink'
                      }`}
                    >
                      {message.reply_to_id && (
                        <div
                          className={`mb-1 rounded-lg border-l-2 px-2 py-1 text-xs ${
                            isMine
                              ? 'border-ink/40 bg-black/15 text-ink/80'
                              : 'border-rose bg-app/60 text-muted'
                          }`}
                        >
                          <p className="font-medium text-rose">
                            {original
                              ? nameOf(profiles[original.sender_id])
                              : 'Reply'}
                          </p>
                          <p className="line-clamp-2">{previewOf(original)}</p>
                        </div>
                      )}
                      {!isMine && (
                        <p className="mb-0.5 text-xs font-medium text-rose">
                          {nameOf(profile)}
                        </p>
                      )}

                      {message.kind !== 'text' ? (
                        <MessageMedia
                          message={message}
                          isMine={isMine}
                          onViewOnceOpened={markViewOnceOpened}
                        />
                      ) : (
                        <p className="whitespace-pre-wrap break-words text-sm">
                          {message.content}
                        </p>
                      )}

                      <div
                        className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                          isMine ? 'text-ink/70' : 'text-muted'
                        }`}
                      >
                        <span>
                          {new Date(message.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {isMine &&
                          (seen ? (
                            <CheckCheck className="h-3.5 w-3.5 text-rose" aria-label="Seen" />
                          ) : (
                            <Check className="h-3.5 w-3.5" aria-label="Sent" />
                          ))}
                      </div>
                    </div>

                    {pickerFor === message.id && (
                      <div
                        className={`absolute -top-10 z-10 flex items-center gap-0.5 rounded-full border border-line bg-surface px-2 py-1 shadow-xl ${
                          isMine ? 'right-0' : 'left-0'
                        }`}
                        onClick={(event) => event.stopPropagation()}
                      >
                        {QUICK_REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            onClick={() => {
                              void toggleReaction(message.id, emoji)
                              setPickerFor(null)
                            }}
                            className="rounded-full px-1 text-lg transition hover:scale-125"
                            aria-label={`React with ${emoji}`}
                          >
                            {emoji}
                          </button>
                        ))}
                        <button
                          onClick={() => {
                            setReplyTo(message)
                            setPickerFor(null)
                          }}
                          className="ml-1 rounded-full p-1 text-muted hover:text-rose"
                          aria-label="Reply"
                        >
                          <Reply className="h-4 w-4" />
                        </button>
                        {isMine && (
                          <button
                            onClick={() => {
                              setConfirmDelete(message)
                              setDeleteError('')
                              setPickerFor(null)
                            }}
                            className="rounded-full p-1 text-muted hover:text-rose"
                            aria-label="Delete message"
                            title="Delete message"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    )}

                    {summary.length > 0 && (
                      <div
                        className={`mt-1 flex flex-wrap gap-1 ${
                          isMine ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        {summary.map(([emoji, count]) => (
                          <button
                            key={emoji}
                            onClick={() => void toggleReaction(message.id, emoji)}
                            className="rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-xs text-gold"
                          >
                            {emoji}
                            {count > 1 ? ` ${count}` : ''}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
          <div ref={bottomRef} />
        </div>

        <div className="shrink-0 border-t border-line bg-surface p-3">
          <div className="h-5 px-1 text-xs text-rose">
            {sendingMedia
              ? `Uploading${uploadProgress !== null ? ` ${uploadProgress}%` : ''}…`
              : typingLabel(typingNames)}
          </div>

          {replyTo && (
            <div className="mb-2 flex items-start justify-between gap-2 rounded-lg border-l-2 border-rose bg-app px-3 py-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-rose">
                  Replying to {nameOf(profiles[replyTo.sender_id])}
                </p>
                <p className="truncate text-xs text-muted">{previewOf(replyTo)}</p>
              </div>
              <button
                onClick={() => setReplyTo(null)}
                className="text-muted hover:text-ink"
                aria-label="Cancel reply"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {attachment && (
            <div className="mb-2 flex items-center gap-3 rounded-lg border border-mauve-800 bg-app p-2">
              {attachmentKind === 'image' ? (
                <img
                  src={attachment.previewUrl}
                  alt="Attachment preview"
                  className="h-14 w-14 rounded-md object-cover"
                />
              ) : (
                <video
                  src={attachment.previewUrl}
                  muted
                  preload="metadata"
                  className="h-14 w-14 rounded-md object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ink">
                  {attachment.file.name || 'Attachment'}
                </p>
                <p className="text-xs text-muted">
                  {(attachment.file.size / (1024 * 1024)).toFixed(1)} MB
                </p>
                {attachmentKind === 'image' && (
                  <button
                    onClick={() =>
                      setAttachment((prev) =>
                        prev ? { ...prev, viewOnce: !prev.viewOnce } : prev,
                      )
                    }
                    className={`mt-1 flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ${
                      attachment.viewOnce
                        ? 'bg-gold-500/15 text-gold-400'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    <EyeOff className="h-3 w-3" />
                    {attachment.viewOnce ? 'View once: on' : 'View once'}
                  </button>
                )}
              </div>
              <button
                onClick={clearAttachment}
                className="text-muted hover:text-ink"
                aria-label="Remove attachment"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {error && <p className="mb-2 px-1 text-sm text-rose">{error}</p>}

          <div className="flex items-center gap-2">
            {!recordingVoice && (
              <>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={sendingMedia}
                  className="rounded-full border border-line p-2.5 text-muted hover:text-rose disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Attach photo or video"
                  title="Attach photo or video"
                >
                  <Paperclip className="h-5 w-5" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <input
                  type="text"
                  placeholder="Type a message..."
                  value={draft}
                  onChange={(event) => {
                    setDraft(event.target.value)
                    sendTyping()
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void handleSend()
                  }}
                  className="flex-1 rounded-full border border-line bg-app px-4 py-2 text-ink placeholder:text-muted outline-none focus:border-rose"
                />
              </>
            )}

            {canSend && !recordingVoice && (
              <button
                onClick={() => void handleSend()}
                disabled={sendingMedia}
                className="rounded-full bg-bubble p-2.5 text-ink hover:bg-rose disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Send"
              >
                <Send className="h-5 w-5" />
              </button>
            )}

            {showRecorder && (
              <VoiceRecorder
                onRecorded={handleVoiceRecorded}
                onError={setError}
                onRecordingChange={setRecordingVoice}
                disabled={sendingMedia}
              />
            )}
          </div>
        </div>
      </main>

      {/* Heart burst when either partner sends a nudge */}
      {lastNudge && (
        <div
          key={lastNudge.id}
          className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center"
          aria-hidden
        >
          <div className="relative">
            <div className="heart-burst text-7xl">💗</div>
            <span
              className="heart-burst absolute -left-12 top-3 text-3xl"
              style={{ animationDelay: '120ms' }}
            >
              💕
            </span>
            <span
              className="heart-burst absolute -right-12 top-6 text-4xl"
              style={{ animationDelay: '240ms' }}
            >
              💖
            </span>
          </div>
        </div>
      )}

      {profileOpen && user && (
        <ProfileDialog
          user={user}
          profile={currentProfile}
          onClose={() => setProfileOpen(false)}
          onSaved={(updates) => updateLocalProfile(user.id, updates)}
        />
      )}

      {hubTab && user && (
        <CoupleHub
          user={user}
          profiles={profiles}
          partnerId={partnerId}
          initialTab={hubTab}
          onClose={() => setHubTab(null)}
        />
      )}

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => {
            if (!deleting) setConfirmDelete(null)
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Delete message"
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="text-lg font-semibold text-ink">Delete this message?</h2>
            <p className="mt-2 text-sm text-muted">
              It disappears for both of you.
              {confirmDelete.media_path
                ? ' The uploaded file is also removed from storage.'
                : ''}
            </p>
            {deleteError && <p className="mt-2 text-sm text-rose">{deleteError}</p>}
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setConfirmDelete(null)}
                disabled={deleting}
                className="flex-1 rounded-lg border border-line py-2 font-medium text-muted hover:bg-line disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleDeleteMessage()}
                disabled={deleting}
                className="flex-1 rounded-lg bg-love-700 py-2 font-medium text-ink hover:bg-love-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
