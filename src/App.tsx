import { Navigate, Route, Routes } from 'react-router-dom'
import Chat from './pages/Chat'
import Login from './pages/Login'
import { useChatStore } from './store'

export default function App() {
  const user = useChatStore((state) => state.user)

  return (
    <Routes>
      <Route path="/" element={<Navigate to={user ? '/chat' : '/login'} replace />} />
      <Route path="/login" element={user ? <Navigate to="/chat" replace /> : <Login />} />
      <Route path="/chat" element={user ? <Chat /> : <Navigate to="/login" replace />} />
    </Routes>
  )
}
