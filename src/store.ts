import type { User } from '@supabase/supabase-js'
import { create } from 'zustand'

type AuthState = {
  user: User | null
  ready: boolean
  setUser: (user: User | null) => void
  setReady: () => void
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  ready: false,
  setUser: (user) => set({ user }),
  setReady: () => set({ ready: true }),
}))
