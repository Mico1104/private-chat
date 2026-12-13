import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const ChatStore = create(persist((set, get) => ({
  user: null,
  messages: [],
  addMessage: (message) => set(state => ({
    messages: [...state.messages, message],
  })),
  setUser: (user) => set({ user }),
  reset: () => set({ user: null, messages: [] }),
}), {
  name: 'chat-storage',
}));
export default ChatStore;