import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import ChatStore from './store';
import 'tailwindcss/tailwind.css';

// Initialize store with persisted state
const root = ReactDOM.createRoot(document.getElementById('root'));

function initStore() {
  const storedUser = localStorage.getItem('chatUser');
  if (storedUser) {
    ChatStore.setUser(storedUser);
  }
}

initStore();

root.render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
);