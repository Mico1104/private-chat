import { Home, Images, MessageCircle } from 'lucide-react'
import { useChatStore, type AppTab } from '../store/useChatStore'

const TABS: { id: AppTab; label: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'Home', icon: Home },
  { id: 'memories', label: 'Memory Lane', icon: Images },
  { id: 'chat', label: 'Chat', icon: MessageCircle },
]

export default function BottomNav() {
  const activeTab = useChatStore((state) => state.activeTab)
  const setActiveTab = useChatStore((state) => state.setActiveTab)

  return (
    <nav
      aria-label="Main navigation"
      className="relative z-40 shrink-0 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <div className="pointer-events-none absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-love-600/60 to-transparent" />
      <div className="mx-auto grid w-full max-w-2xl grid-cols-3 gap-1 px-2 py-1.5">
        {TABS.map((tab) => {
          const active = activeTab === tab.id
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`group flex flex-col items-center gap-1 rounded-2xl py-1.5 text-[10px] font-medium transition ${
                active ? 'text-love-300' : 'text-muted hover:text-ink'
              }`}
            >
              <span
                className={`flex h-8 w-12 items-center justify-center rounded-full transition ${
                  active
                    ? 'bg-love-600/20 text-love-300 shadow-[0_0_20px_-4px_rgba(225,29,72,0.8)]'
                    : 'bg-transparent group-hover:bg-line/60'
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] ${
                    active && tab.id === 'chat' ? 'fill-love-500/30' : ''
                  }`}
                  strokeWidth={active ? 2.2 : 1.8}
                />
              </span>
              {tab.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
