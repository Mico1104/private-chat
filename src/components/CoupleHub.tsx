import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Gamepad2, Heart, Lock, Sparkles, X } from 'lucide-react'
import type { Profile } from '../hooks/useChatRoom'
import VaultPanel from './VaultPanel'
import DailyPromptPanel from './DailyPromptPanel'
import GamesPanel from './GamesPanel'

export type HubTab = 'vault' | 'daily' | 'games'

type CoupleHubProps = {
  user: User
  profiles: Record<string, Profile>
  partnerId: string | null
  initialTab?: HubTab
  onClose: () => void
}

const TABS: { key: HubTab; label: string; icon: typeof Lock }[] = [
  { key: 'vault', label: 'Vault', icon: Lock },
  { key: 'daily', label: 'Daily', icon: Sparkles },
  { key: 'games', label: 'Games', icon: Gamepad2 },
]

export default function CoupleHub({
  user,
  profiles,
  partnerId,
  initialTab = 'vault',
  onClose,
}: CoupleHubProps) {
  const [tab, setTab] = useState<HubTab>(initialTab)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex bg-black/60 md:justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Our little world"
    >
      <div
        className="flex h-full w-full flex-col bg-app md:w-[27rem] md:border-l md:border-line"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between border-b border-line bg-surface px-4 py-3">
          <div className="flex items-center gap-2">
            <Heart className="h-5 w-5 text-rose" />
            <div>
              <h2 className="font-semibold text-ink">Our little world</h2>
              <p className="text-xs text-muted">Notes, questions and games</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-muted hover:bg-line hover:text-ink"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <nav className="flex shrink-0 gap-1 border-b border-line bg-surface/60 px-3 py-2">
          {TABS.map(({ key, label, icon: Icon }) => {
            const active = tab === key
            return (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-sm ${
                  active
                    ? 'bg-love-600/20 font-medium text-love-200'
                    : 'text-muted hover:bg-line/50 hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            )
          })}
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className={tab === 'vault' ? '' : 'hidden'}>
            <VaultPanel user={user} profiles={profiles} partnerId={partnerId} />
          </div>
          <div className={tab === 'daily' ? '' : 'hidden'}>
            <DailyPromptPanel user={user} profiles={profiles} />
          </div>
          <div className={tab === 'games' ? '' : 'hidden'}>
            <GamesPanel user={user} profiles={profiles} partnerId={partnerId} />
          </div>
        </div>
      </div>
    </div>
  )
}
