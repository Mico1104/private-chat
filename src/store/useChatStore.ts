import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type AppTab = 'dashboard' | 'memories' | 'chat'

export type LoveFrame = {
  imageUrl: string
  quote: string
  author: string
  /** CSS object-position, e.g. "50% 35%". */
  position: string
}

export type Memory = {
  id: string
  imageUrl: string
  title: string
  date: string
  caption: string
  liked: boolean
}

const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1518199266791-5375a83190b7?q=80&w=1400&auto=format&fit=crop'

const DEFAULT_LOVE_FRAME: LoveFrame = {
  imageUrl: DEFAULT_IMAGE,
  quote: 'In all the world, there is no heart for me like yours.',
  author: 'Elizabeth Barrett Browning',
  position: '50% 45%',
}

const SAMPLE_MEMORIES: Memory[] = [
  {
    id: 'memory-sunset',
    imageUrl:
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=900&auto=format&fit=crop',
    title: 'Our first sunset',
    date: '2025-06-14',
    caption: 'The sky turned rose gold and neither of us wanted to leave.',
    liked: true,
  },
  {
    id: 'memory-flowers',
    imageUrl:
      'https://images.unsplash.com/photo-1490750967868-88aa4486c946?q=80&w=900&auto=format&fit=crop',
    title: 'Flowers just because',
    date: '2025-08-02',
    caption: 'You showed up at my door with these and the biggest smile.',
    liked: false,
  },
  {
    id: 'memory-coffee',
    imageUrl:
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?q=80&w=900&auto=format&fit=crop',
    title: 'Slow morning coffee',
    date: '2025-09-21',
    caption: 'Rain outside, two cups, and nowhere we had to be.',
    liked: true,
  },
  {
    id: 'memory-city',
    imageUrl:
      'https://images.unsplash.com/photo-1519501025264-65ba15a82390?q=80&w=900&auto=format&fit=crop',
    title: 'City lights & you',
    date: '2025-11-08',
    caption: 'We walked until our feet hurt and talked about everything.',
    liked: false,
  },
]

function newId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

type ChatUiState = {
  activeTab: AppTab
  loveFrame: LoveFrame
  memories: Memory[]
  setActiveTab: (tab: AppTab) => void
  updateLoveFrame: (data: Partial<LoveFrame>) => void
  addMemory: (
    memory: Omit<Memory, 'id' | 'liked'> & { id?: string; liked?: boolean },
  ) => void
  toggleLikeMemory: (id: string) => void
}

export const useChatStore = create<ChatUiState>()(
  persist(
    (set) => ({
      activeTab: 'dashboard',
      loveFrame: DEFAULT_LOVE_FRAME,
      memories: SAMPLE_MEMORIES,
      setActiveTab: (tab) => set({ activeTab: tab }),
      updateLoveFrame: (data) =>
        set((state) => ({ loveFrame: { ...state.loveFrame, ...data } })),
      addMemory: (memory) =>
        set((state) => ({
          memories: [
            { liked: false, ...memory, id: memory.id ?? newId() },
            ...state.memories,
          ],
        })),
      toggleLikeMemory: (id) =>
        set((state) => ({
          memories: state.memories.map((memory) =>
            memory.id === id ? { ...memory, liked: !memory.liked } : memory,
          ),
        })),
    }),
    {
      name: 'midnight-rose-love-store',
      // The active view is intentionally not persisted: the app always opens
      // on the Love Dashboard.
      partialize: (state) => ({
        loveFrame: state.loveFrame,
        memories: state.memories,
      }),
    },
  ),
)
