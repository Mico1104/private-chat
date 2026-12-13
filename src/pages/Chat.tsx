import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, CheckCheck, LogOut, Reply, Send, Users, X } from 'lucide-react'
import Avatar from '../components/Avatar'
import ProfileDialog from '../components/ProfileDialog'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../store'
import { useChatRoom, type MessageRow, type Profile } from '../hooks/useChatRoom'

const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '🔥', '👍']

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
    toggleReaction,
  } = useChatRoom(user)

  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)
  const [replyTo, setReplyTo] = useState<MessageRow | null>(null)
  const [pickerFor, setPickerFor] = useState<string | null>(null)

  const bottomRef = useRef<HTMLDivElement>(null)
  const longPressTimer = useRef<number | null>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, typingIds.length])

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

  const handleSend = async () => {
    const text = draft.trim()
    if (!text) return
    setError('')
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

  const handleLogout = () => {
    void supabase.auth.signOut()
  }

  const clearLongPress = () => {
    if (longPressTimer.current) {
      window.clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }

  const currentProfile = user ? profiles[user.id] : undefined
  const onlineCount = onlineIds.length
  const typingNames = typingIds.map((id) => nameOf(profiles[id], 'Someone'))

  return (
    <div className="flex h-screen bg-app text-ink">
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
      <main className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3">
          <button
            onClick={() => setProfileOpen(true)}
            className="flex items-center gap-3 rounded-lg px-1 py-1 text-left hover:bg-line/40"
            title="Edit your profile"
          >
            <Avatar
              name={nameOf(currentProfile, user?.email ?? undefined)}
              src={currentProfile?.avatar_url}
              online
              showStatus
            />
            <span>
              <span className="block font-semibold text-ink">Private Chat</span>
              <span className="block text-xs text-muted">
                {onlineCount} online · {nameOf(currentProfile, user?.email ?? '')}
              </span>
            </span>
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-line hover:text-ink"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </header>

        <div
          className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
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
                          <p className="line-clamp-2">
                            {original?.content ?? 'Original message'}
                          </p>
                        </div>
                      )}
                      {!isMine && (
                        <p className="mb-0.5 text-xs font-medium text-rose">
                          {nameOf(profile)}
                        </p>
                      )}
                      <p className="whitespace-pre-wrap break-words text-sm">
                        {message.content}
                      </p>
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

        <div className="border-t border-line bg-surface p-3">
          <div className="h-5 px-1 text-xs text-rose">{typingLabel(typingNames)}</div>

          {replyTo && (
            <div className="mb-2 flex items-start justify-between gap-2 rounded-lg border-l-2 border-rose bg-app px-3 py-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-rose">
                  Replying to {nameOf(profiles[replyTo.sender_id])}
                </p>
                <p className="truncate text-xs text-muted">{replyTo.content}</p>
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

          {error && <p className="mb-2 px-1 text-sm text-rose">{error}</p>}
          <div className="flex items-center gap-2">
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
            <button
              onClick={() => void handleSend()}
              disabled={!draft.trim()}
              className="rounded-full bg-bubble p-2.5 text-ink hover:bg-rose disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="h-5 w-5" />
            </button>
          </div>
        </div>
      </main>

      {profileOpen && user && (
        <ProfileDialog
          user={user}
          profile={currentProfile}
          onClose={() => setProfileOpen(false)}
        />
      )}
    </div>
  )
}
