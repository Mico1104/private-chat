import { useState, useEffect } from 'react';
import { useChatStore } from '../store';
import { InputIcon, SendIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Chat() {
  const { user, messages, addMessage } = useChatStore();
  const navigate = useNavigate();
  const [newMessage, setNewMessage] = useState('');
  const [participants, setParticipants] = useState(['Alice', 'Bob', 'Charlie']); // three users

  // Load messages from local storage on mount
  useEffect(() => {
    const stored = localStorage.getItem('chatMessages');
    if (stored) {
      try {
        const msgs = JSON.parse(stored);
        msgs.forEach((msg) => addMessage(msg));
      } catch (e) {
        console.error('Failed to parse messages', e);
      }
    }
  }, [addMessage]);

  const handleSend = () => {
    if (!newMessage.trim() || !user) return;
    const msg = {
      id: Date.now(),
      sender: user,
      text: newMessage,
      timestamp: new Date().toISOString(),
    };
    addMessage(msg);
    setNewMessage('');
    // persist messages
    localStorage.setItem('chatMessages', JSON.stringify(messages));
  };

  return (
    <div className="flex min-h-screen">
      {/* Sidebar with participants */}
      <nav className="w-1/4 bg-gray-200 p-4">
        <h3 className="text-lg font-semibold mb-4">Participants</h3>
        <ul className="space-y-2">
          {participants.map((p, i) => (
            <li key={i} className="flex items-center">
              <span className="mr-2">{p}</span>
              {i < participants.length - 1 && <span className="text-gray-500">·</span>}
            </li>
          ))}
        </ul>
      </nav>

      {/* Main chat area */}
      <div className="w-3/4 p-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">Group Chat</h2>
          <button
            onClick={() => navigate('/login')}
            className="text-sm text-gray-500 hover:underline"
          >
            Logout
          </button>
        </div>

        {/* Message list */}
        <ul className="space-y-2 max-h-64 overflow-y-auto border-b pb-2">
          {messages.map((msg) => (
            <li
              key={msg.id}
              className={`flex ${msg.sender === user ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-xs p-2 rounded ${msg.sender === user ? 'bg-blue-500 text-white' : 'bg-gray-200'}`}
              >
                {msg.text}
              </div>
              <span className="text-xs text-gray-500 ms-2">
                {new Date(msg.timestamp).toLocaleTimeString()}
              </span>
            </li>
          ))}
        </ul>

        {/* Input area */}
        <div className="flex mt-4">
          <input
            type="text"
            placeholder="Type a message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            className="flex-1 p-2 border border-gray-300 rounded-lg focus:border-blue-500"
          />
          <button
            onClick={handleSend}
            className="ml-2 bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700"
          >
            <SendIcon className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}