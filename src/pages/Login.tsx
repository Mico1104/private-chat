import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Phone, ShieldCheck } from 'lucide-react'
import { MAX_ACCOUNTS, useChatStore } from '../store'

export default function Login() {
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const register = useChatStore((state) => state.register)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const result = register(phone)
    if (!result.ok) {
      setError(result.error)
      return
    }
    navigate('/chat')
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 rounded-full bg-blue-100 p-3">
            <ShieldCheck className="h-7 w-7 text-blue-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Private Chat</h1>
          <p className="mt-1 text-sm text-gray-500">
            Sign in with your phone number. Only {MAX_ACCOUNTS} accounts are allowed.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input
              type="tel"
              inputMode="tel"
              placeholder="+234 800 000 0000"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value)
                setError('')
              }}
              className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-3 text-gray-900 outline-none focus:border-blue-500"
            />
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}

          <button
            type="submit"
            className="w-full rounded-lg bg-blue-600 py-2.5 font-medium text-white hover:bg-blue-700"
          >
            Continue
          </button>
        </form>
      </div>
    </div>
  )
}
