import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Message = {
  id: string
  sender: string
  text: string
  timestamp: number
}

type RegisterResult = { ok: true } | { ok: false; error: string }

type ChatState = {
  user: string | null
  accounts: string[]
  messages: Message[]
  register: (phone: string) => RegisterResult
  addMessage: (message: Message) => void
  logout: () => void
}

export const MAX_ACCOUNTS = 3

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      user: null,
      accounts: [],
      messages: [],
      register: (phone) => {
        const trimmed = phone.trim()
        if (!trimmed) return { ok: false, error: 'Phone number required' }
        const { accounts } = get()
        if (!accounts.includes(trimmed) && accounts.length >= MAX_ACCOUNTS) {
          return { ok: false, error: `Only ${MAX_ACCOUNTS} accounts are allowed` }
        }
        set({
          user: trimmed,
          accounts: accounts.includes(trimmed) ? accounts : [...accounts, trimmed],
        })
        return { ok: true }
      },
      addMessage: (message) =>
        set((state) => ({ messages: [...state.messages, message] })),
      logout: () => set({ user: null }),
    }),
    { name: 'private-chat-storage' },
  ),
)
