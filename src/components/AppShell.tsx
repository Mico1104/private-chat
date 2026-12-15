import BottomNav from './BottomNav'
import Dashboard from './Dashboard'
import MemoryLane from './MemoryLane'
import Chat from '../pages/Chat'
import { useChatStore } from '../store/useChatStore'

export default function AppShell() {
  const activeTab = useChatStore((state) => state.activeTab)

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-app text-ink">
      <main className="relative min-h-0 flex-1">
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'memories' && <MemoryLane />}
        {activeTab === 'chat' && <Chat />}
      </main>
      <BottomNav />
    </div>
  )
}
