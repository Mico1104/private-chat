import { useState } from 'react';
import { useChatStore } from '../store';
import { useNavigate } from 'react-router-dom';
import { InputIcon, PhoneIcon } from 'lucide-react';

export default function Login() {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const chatStore = useChatStore();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!phone) {
      setError('Phone number required');
      return;
    }
    chatStore.setUser(phone);
    localStorage.setItem('chatUser', phone);
    navigate('/chat');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100">
      <div className="p-8 bg-white rounded-lg shadow-md w-full max-w-md">
        <h2 className="text-2xl font-bold mb-4 text-center">Private Chat Login</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <PhoneIcon className="w-6 h-6 text-gray-500" />
            <input
              type="tel"
              placeholder="Enter your phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded focus:border-blue-500"
            />
          </div>
          {error && <p className="text-red-500">{error}</p>}
          <button
            type="submit"
            className="w-full bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700"
          >
            Continue as Guest
          </button>
        </form>
      </div>
    </div>
  );
}