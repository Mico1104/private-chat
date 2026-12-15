import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell'
import Login from './pages/Login'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { useAuthStore } from './store'

export default function App() {
  const user = useAuthStore((state) => state.user)
  const ready = useAuthStore((state) => state.ready)
  const setUser = useAuthStore((state) => state.setUser)
  const setReady = useAuthStore((state) => state.setReady)

  useEffect(() => {
    if (!isSupabaseConfigured) return

    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
      setReady()
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setReady()
    })

    return () => subscription.unsubscribe()
  }, [setUser, setReady])

  if (!isSupabaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app p-6">
        <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center">
          <h1 className="text-lg font-semibold text-ink">Supabase isn't configured</h1>
          <p className="mt-2 text-sm text-muted">
            Set <code className="text-rose">VITE_SUPABASE_URL</code> and{' '}
            <code className="text-rose">VITE_SUPABASE_ANON_KEY</code> in your environment
            (Vercel project settings for the deployed app) and redeploy.
          </p>
        </div>
      </div>
    )
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app text-sm text-muted">
        Loading…
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/" element={user ? <AppShell /> : <Navigate to="/login" replace />} />
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      {/* Older links and bookmarks: the app now lives behind the bottom nav. */}
      <Route path="/chat" element={<Navigate to="/" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
