import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, Send, Users } from 'lucide-react'
import { useChatStore } from '../store'

export default function Chat() {
  const user = useChatStore((state) => state.user)
  const accounts = useChatStore((state) => state.accounts)
  const messages = useChatStore((state) => state.messages)
  const addMessage = useChatStore((state) => state.addMessage)
  const logout = useChatStore((state) => state.logout)
  const navigate = useNavigate()

  const [draft, setDraft] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  const handleSend = () => {
    const text = draft.trim()
    if (!text || !user) return
    addMessage({
      id: crypto.randomUUID(),
      sender: user,
      text,
      timestamp: Date.now(),
    })
    setDraft('')
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col border-r border-gray-200 bg-white md:flex">
        <div className="flex items-center gap-2 border-b border-gray-200 px-4 py-4">
          <Users className="h-5 w-5 text-blue-600" />
          <h2 className="font-semibold text-gray-900">Participants</h2>
        </div>
        <ul className="flex-1 space-y-1 overflow-y-auto p-2">
          {accounts.map((account) => (
            <li
              key={account}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100"
            >
              <span className="truncate">{account}</span>
              {account === user && (
                <span className="ml-2 shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700">
                  You
                </span>
              )}
            </li>
          ))}
        </ul>
      </aside>

      {/* Main chat area */}
      <main className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
          <div>
            <h1 className="font-semibold text-gray-900">Private Chat</h1>
            <p className="text-xs text-gray-500">
              {accounts.length} of 3 accounts · signed in as {user}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.length === 0 && (
            <p className="mt-8 text-center text-sm text-gray-400">
              No messages yet. Say hello 👋
            </p>
          )}
          {messages.map((message) => {
            const isMine = message.sender === user
            return (
              <div
                key={message.id}
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[75%] rounded-2xl px-3 py-2 ${
                    isMine
                      ? 'rounded-br-sm bg-blue-600 text-white'
                      : 'rounded-bl-sm bg-white text-gray-900 shadow-sm'
                  }`}
                >
                  {!isMine && (
                    <p className="mb-0.5 text-xs font-medium text-blue-600">
                      {message.sender}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap break-words text-sm">{message.text}</p>
                  <p
                    className={`mt-1 text-right text-[10px] ${
                      isMine ? 'text-blue-100' : 'text-gray-400'
                    }`}
                  >
                    {new Date(message.timestamp).toLocaleTimeString([], {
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
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Type a message..."
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') handleSend()
              }}
              className="flex-1 rounded-full border border-gray-300 px-4 py-2 text-gray-900 outline-none focus:border-blue-500"
            />
            <button
              onClick={handleSend}
              disabled={!draft.trim()}
              className="rounded-full bg-blue-600 p-2.5 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="h-5 w-5" />
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}
