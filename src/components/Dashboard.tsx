import { useEffect, useState } from 'react'
import {
  CalendarDays,
  ChevronRight,
  Heart,
  Loader2,
  MessageCircle,
  Sparkles,
} from 'lucide-react'
import Avatar from './Avatar'
import LoveFrameCard from './LoveFrameCard'
import LoveFrameModal from './LoveFrameModal'
import { useHomeSnapshot } from '../hooks/useHomeSnapshot'
import type { MessageRow } from '../hooks/useChatRoom'
import { moodOf } from '../lib/moods'
import { useAuthStore } from '../store'
import { useChatStore } from '../store/useChatStore'

function greetingFor(hour: number) {
  if (hour < 5) return 'Still up'
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

function shortDate(value: string) {
  const date = new Date(`${value}T12:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function timeAgo(iso: string, now: number) {
  const diff = Math.max(0, now - new Date(iso).getTime())
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return shortDate(iso.slice(0, 10))
}

function previewOf(message: MessageRow | null) {
  if (!message) return 'Send the first message and start your story.'
  if (message.kind === 'audio') return '🎤 Voice note'
  if (message.kind === 'image') return message.view_once ? '👁️ View-once photo' : '📷 Photo'
  if (message.kind === 'video') return '🎬 Video'
  return message.content
}

export default function Dashboard() {
  const user = useAuthStore((state) => state.user)
  const setActiveTab = useChatStore((state) => state.setActiveTab)
  const loveFrame = useChatStore((state) => state.loveFrame)
  const updateLoveFrame = useChatStore((state) => state.updateLoveFrame)
  const memories = useChatStore((state) => state.memories)
  const { profiles, latestMessage, loading } = useHomeSnapshot(user)
  const [frameOpen, setFrameOpen] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const me = user ? profiles[user.id] : undefined
  const partner = Object.values(profiles).find((profile) => profile.id !== user?.id)
  const partnerMood = moodOf(partner?.mood)
  const partnerName =
    partner?.display_name ?? partner?.email?.split('@')[0] ?? 'your love'
  const myName = me?.display_name ?? user?.email?.split('@')[0] ?? 'love'
  const greeting = greetingFor(new Date(now).getHours())
  const sentByMe = latestMessage?.sender_id === user?.id
  const preview = previewOf(latestMessage)

  return (
    <div className="h-full overflow-y-auto">
      <div className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(75%_100%_at_50%_0%,rgba(225,29,72,0.22),transparent)]" />

        <div className="relative mx-auto w-full max-w-2xl px-4 pb-10 pt-6">
          <header className="animate-rise-in flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={myName} src={me?.avatar_url} />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">
                  <Sparkles className="h-3 w-3" />
                  Our little world
                </p>
                <h1 className="truncate font-serif text-2xl leading-tight text-ink">
                  {greeting}, {myName}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className="max-w-[42%] shrink-0 rounded-2xl border border-line bg-surface/90 px-3 py-2 text-left backdrop-blur transition hover:border-love-700"
              title={
                partnerMood
                  ? `${partnerName} is feeling ${partnerMood.label.toLowerCase()}`
                  : 'Set your mood in chat'
              }
            >
              <span className="block text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
                {loading ? 'Syncing' : `${partnerName}'s mood`}
              </span>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-ink">
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-rose" />
                ) : partnerMood ? (
                  <>
                    <span aria-hidden>{partnerMood.emoji}</span>
                    <span className="truncate">{partnerMood.label}</span>
                  </>
                ) : (
                  <>
                    <Heart className="h-3.5 w-3.5 text-love-400" />
                    <span className="truncate">No mood yet</span>
                  </>
                )}
              </span>
            </button>
          </header>

          <div className="mt-5">
            <LoveFrameCard loveFrame={loveFrame} onEdit={() => setFrameOpen(true)} />
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className="animate-love-glow mt-5 flex w-full items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-r from-love-600 via-love-700 to-love-800 px-4 py-4 text-left transition hover:brightness-110"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 backdrop-blur">
              <MessageCircle className="h-5 w-5 fill-white/10 text-ink" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                Continue Our Chat
                <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              </span>
              <span className="mt-0.5 block truncate text-xs text-love-50/90">
                {sentByMe ? 'You: ' : latestMessage ? `${partnerName}: ` : ''}
                {preview}
                {latestMessage ? ` · ${timeAgo(latestMessage.created_at, now)}` : ''}
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-love-100" />
          </button>

          <section className="mt-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
                <Heart className="h-3 w-3 text-love-500" />
                Recent memories
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('memories')}
                className="inline-flex items-center gap-0.5 text-xs font-medium text-rose transition hover:text-love-300"
              >
                See all
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {memories.length === 0 ? (
              <button
                type="button"
                onClick={() => setActiveTab('memories')}
                className="flex w-full flex-col items-center gap-1 rounded-2xl border border-dashed border-line bg-surface/60 py-7 text-sm text-muted transition hover:border-love-700 hover:text-ink"
              >
                <CalendarDays className="h-5 w-5 text-love-500" />
                Start your memory lane
              </button>
            ) : (
              <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 no-scrollbar">
                {memories.slice(0, 6).map((memory) => (
                  <button
                    key={memory.id}
                    type="button"
                    onClick={() => setActiveTab('memories')}
                    className="group relative w-36 shrink-0 snap-start overflow-hidden rounded-2xl border border-line bg-surface text-left transition hover:border-love-700"
                  >
                    <div className="aspect-[4/5]">
                      <img
                        src={memory.imageUrl}
                        alt={memory.title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0F0A0E] via-transparent to-transparent" />
                    {memory.liked && (
                      <span className="absolute right-1.5 top-1.5 rounded-full bg-black/45 p-1 backdrop-blur">
                        <Heart className="h-3 w-3 fill-love-400 text-love-400" />
                      </span>
                    )}
                    <div className="absolute inset-x-0 bottom-0 p-2.5">
                      <p className="truncate text-xs font-semibold text-ink">
                        {memory.title}
                      </p>
                      <p className="truncate text-[10px] text-muted">
                        {shortDate(memory.date)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {frameOpen && (
        <LoveFrameModal
          loveFrame={loveFrame}
          onSave={updateLoveFrame}
          onClose={() => setFrameOpen(false)}
        />
      )}
    </div>
  )
}
