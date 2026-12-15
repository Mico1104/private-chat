# Private Chat

A private chat app built with React, TypeScript, Vite, Tailwind CSS and Supabase.

## Supabase setup

1. Copy `.env.example` to `.env.local` and fill in your project URL and anon/publishable key (Supabase dashboard → Project Settings → API).
2. Auth uses email + password. Email confirmation is enabled by default on hosted projects; either confirm via the email link or turn off **Confirm email** in the dashboard (Authentication → Providers → Email) while developing.
3. Set the **Site URL** (Authentication → URL Configuration) to your production URL (for example your Vercel deployment). Add `http://localhost:5173` under **Additional Redirect URLs** so local development keeps working.
4. Run the files in `supabase/migrations/` in order in the SQL Editor (or via `supabase db push`). They create the `profiles` and `messages` tables (with RLS), the avatar storage bucket, the Realtime publication, the media bucket, receipts/reactions/replies, live moods, message deletion, the vault, daily prompts, the mini games, and profile gender, and revoke the public execute permission from the platform's `rls_auto_enable()` helper.

## Features

- Email + password auth via Supabase Auth
- Realtime chat: messages appear instantly (Postgres Changes)
- Live presence: online dots and "last seen" timestamps
- Typing indicators (Realtime Broadcast)
- Read receipts (single/double check), emoji reactions (double-tap or long-press), and swipe-to-reply with quoted replies
- Voice notes recorded in the browser (Web Audio / MediaRecorder) and shared photos/videos, stored in a private Supabase Storage bucket
- Delete your own messages: long-press (or double-click) a message you sent and tap the bin. Uploaded photos, videos and voice notes are removed from Storage too
- Ephemeral view-once photos: recipients see a blurred preview, and the file is deleted from Storage once opened
- Vault & Love Notes: seal a note, voice note, photo or video that only opens on a chosen date and time, or when your partner taps "Open when you miss me" / "Open when you had a rough day". Vault media stays locked in Storage until the item unlocks
- Daily question: one shared prompt per day; neither partner sees the other's answer until both have replied
- Mini couple games: live Tic-Tac-Toe and Would You Rather rounds that sync over Realtime
- Live mood badges (Missing you, Busy at work, Hungry, Sleepy…) synced over Realtime, plus a "Nudge" button that vibrates the other phone (where supported) and plays a heart burst
- Gendered copy: choose male or female at sign-up (or later in your profile) and the app refers to your partner as she or he, with a neutral fallback until it is set
- WhatsApp-style profiles: display name and profile picture (Supabase Storage)
- Midnight Rose & Warm Velvet dark theme
- Love Dashboard: a romantic home screen with a greeting, your partner's live mood, a spotlight Love Frame (your photo + quote), a glowing "Continue Our Chat" banner with the latest message, and a horizontal strip of recent memories
- Love Frame editor: pick a photo from your phone, write your own quote and author, and nudge the photo focus; saved on this device
- Memory Lane: a two-column photo keepsake gallery. Add a photo, title, date and note, tap a memory for a full-screen preview, like it, or jump into Chat to talk about it. Saved on this device
- Bottom navigation: Home, Memory Lane and Chat

> Voice notes need microphone permission and a secure context (HTTPS or `localhost`).
> View-once photos are a best-effort privacy feature: the UI and Storage policies
> delete and hide the image after the first open, but a determined recipient could
> still capture what they see on screen.
>
> Vault media is sealed server-side: photos, videos and voice notes cannot be
> fetched from Storage until the item unlocks. Text notes and titles stay hidden
> in the UI until then (like the view-once feature, this is not a defence against
> someone inspecting network traffic). The unlock condition is always visible so
> the sealed card can show how it opens.
>
> The Love Frame and Memory Lane are personal keepsakes stored in this browser's
> `localStorage` (photos are downscaled first). They are not uploaded to Supabase,
> so they stay on the device and do not sync between phones.

## Deploying to Vercel

Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under Project → Settings → Environment Variables, then redeploy. Without them the app shows a setup notice instead of rendering. `vercel.json` contains the SPA rewrite so deep links like `/chat` work.

## Development

```bash
npm install
npm run dev
```

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
