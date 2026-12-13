import { useEffect, useMemo, useRef, useState } from 'react'
import { LogOut, Send, Users } from 'lucide-react'
import Avatar from '../components/Avatar'
import ProfileDialog from '../components/ProfileDialog'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../store'
import { useChatRoom, type Profile } from '../hooks/useChatRoom'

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
  const { loading, messages, profiles, onlineIds, typingIds, sendMessage, sendTyping } =
    useChatRoom(user)

  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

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

  const handleSend = async () => {
    const text = draft.trim()
    if (!text) return
    setError('')
    setDraft('')
    try {
      await sendMessage(text)
    } catch (err) {
      setDraft(text)
      setError(err instanceof Error ? err.message : 'Could not send message')
    }
  }

  const handleLogout = () => {
    void supabase.auth.signOut()
  }

  const currentProfile = user ? profiles[user.id] : undefined
  const onlineCount = onlineIds.length
  const typingNames = typingIds.map((id) => nameOf(profiles[id], 'Someone'))

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="hidden w-72 flex-col border-r border-gray-200 bg-white md:flex">
        <div className="flex items-center gap-2 border-b border-gray-200 px-4 py-4">
          <Users className="h-5 w-5 text-blue-600" />
          <h2 className="font-semibold text-gray-900">Participants</h2>
        </div>
        <ul className="flex-1 space-y-1 overflow-y-auto p-2">
          {participants.length === 0 && (
            <li className="px-3 py-2 text-sm text-gray-400">Nobody here yet.</li>
          )}
          {participants.map((profile) => {
            const online = onlineIds.includes(profile.id)
            return (
              <li
                key={profile.id}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100"
              >
                <Avatar
                  name={nameOf(profile)}
                  src={profile.avatar_url}
                  online={online}
                  showStatus
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{nameOf(profile)}</span>
                  <span className="block truncate text-xs text-gray-400">
                    {online ? 'Online' : `Last seen ${lastSeen(profile.last_seen_at)}`}
                  </span>
                </span>
                {profile.id === user?.id && (
                  <span className="shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700">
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
        <header className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
          <button
            onClick={() => setProfileOpen(true)}
            className="flex items-center gap-3 rounded-lg px-1 py-1 text-left hover:bg-gray-50"
            title="Edit your profile"
          >
            <Avatar
              name={nameOf(currentProfile, user?.email ?? undefined)}
              src={currentProfile?.avatar_url}
              online
              showStatus
            />
            <span>
              <span className="block font-semibold text-gray-900">Private Chat</span>
              <span className="block text-xs text-gray-500">
                {onlineCount} online · {nameOf(currentProfile, user?.email ?? '')}
              </span>
            </span>
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {loading && (
            <p className="mt-8 text-center text-sm text-gray-400">Loading messages…</p>
          )}
          {!loading && messages.length === 0 && (
            <p className="mt-8 text-center text-sm text-gray-400">
              No messages yet. Say hello 👋
            </p>
          )}
          {messages.map((message) => {
            const isMine = message.sender_id === user?.id
            const profile = profiles[message.sender_id]
            return (
              <div
                key={message.id}
                className={`flex items-end gap-2 ${
                  isMine ? 'justify-end' : 'justify-start'
                }`}
              >
                {!isMine && (
                  <Avatar
                    name={nameOf(profile)}
                    src={profile?.avatar_url}
                    size="sm"
                  />
                )}
                <div
                  className={`max-w-[75%] rounded-2xl px-3 py-2 ${
                    isMine
                      ? 'rounded-br-sm bg-blue-600 text-white'
                      : 'rounded-bl-sm bg-white text-gray-900 shadow-sm'
                  }`}
                >
                  {!isMine && (
                    <p className="mb-0.5 text-xs font-medium text-blue-600">
                      {nameOf(profile)}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap break-words text-sm">
                    {message.content}
                  </p>
                  <p
                    className={`mt-1 text-right text-[10px] ${
                      isMine ? 'text-blue-100' : 'text-gray-400'
                    }`}
                  >
                    {new Date(message.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
            )
          })}
          <div ref={bottomRef} />
        </div>

        <div className="border-t border-gray-200 bg-white p-3">
          <div className="h-5 px-1 text-xs text-gray-500">
            {typingLabel(typingNames)}
          </div>
          {error && <p className="mb-2 px-1 text-sm text-red-500">{error}</p>}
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
              className="flex-1 rounded-full border border-gray-300 px-4 py-2 text-gray-900 outline-none focus:border-blue-500"
            />
            <button
              onClick={() => void handleSend()}
              disabled={!draft.trim()}
              className="rounded-full bg-blue-600 p-2.5 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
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
