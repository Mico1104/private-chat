import { useState } from 'react'
import { Lock, Mail, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { Gender } from '../lib/pronouns'

type Mode = 'signin' | 'signup'

export default function Login() {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [gender, setGender] = useState<Gender | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)

  const isSignup = mode === 'signup'

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setNotice('')

    if (isSignup && !gender) {
      setError('Choose male or female so the app knows how to refer to your partner.')
      return
    }

    setLoading(true)
    try {
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { gender } },
        })
        if (error) throw error
        if (!data.session) {
          setNotice('Account created. Check your email to confirm it, then sign in.')
          setMode('signin')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (error) throw error
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-app p-4">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-8 shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 rounded-full bg-bubble/15 p-3">
            <ShieldCheck className="h-7 w-7 text-rose" />
          </div>
          <h1 className="text-2xl font-bold text-ink">Private Chat</h1>
          <p className="mt-1 text-sm text-muted">
            {isSignup
              ? 'Create an account to start chatting.'
              : 'Sign in to continue.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
            <input
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              required
              onChange={(event) => {
                setEmail(event.target.value)
                setError('')
              }}
              className="w-full rounded-lg border border-line bg-app py-2.5 pl-10 pr-3 text-ink placeholder:text-muted outline-none focus:border-rose"
            />
          </div>

          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
            <input
              type="password"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              placeholder="Password (min. 6 characters)"
              value={password}
              required
              minLength={6}
              onChange={(event) => {
                setPassword(event.target.value)
                setError('')
              }}
              className="w-full rounded-lg border border-line bg-app py-2.5 pl-10 pr-3 text-ink placeholder:text-muted outline-none focus:border-rose"
            />
          </div>

          {isSignup && (
            <div>
              <p className="mb-1.5 text-sm font-medium text-muted">I am</p>
              <div className="grid grid-cols-2 gap-2">
                {(['male', 'female'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setGender(option)
                      setError('')
                    }}
                    className={`rounded-lg border py-2 text-sm font-medium transition ${
                      gender === option
                        ? 'border-love-600 bg-love-600/20 text-love-200'
                        : 'border-line text-muted hover:border-love-700 hover:text-ink'
                    }`}
                  >
                    {option === 'male' ? 'Male' : 'Female'}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted">
                We use this to refer to your partner as she or he.
              </p>
            </div>
          )}

          {error && <p className="text-sm text-rose">{error}</p>}
          {notice && <p className="text-sm text-gold">{notice}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-bubble py-2.5 font-medium text-ink hover:bg-rose disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-muted">
          {isSignup ? 'Already have an account?' : 'No account yet?'}{' '}
          <button
            type="button"
            onClick={() => {
              setMode(isSignup ? 'signin' : 'signup')
              setError('')
              setNotice('')
            }}
            className="font-medium text-rose hover:underline"
          >
            {isSignup ? 'Sign in' : 'Create one'}
          </button>
        </p>
      </div>
    </div>
  )
}
