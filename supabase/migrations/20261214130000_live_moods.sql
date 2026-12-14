-- Private Chat: live mood badges on profiles.
-- Paste into Supabase Dashboard → SQL Editor (or run it with the Supabase CLI).
-- Safe to re-run.

alter table public.profiles
  add column if not exists mood text,
  add column if not exists mood_updated_at timestamptz;

alter table public.profiles drop constraint if exists profiles_mood_check;
alter table public.profiles add constraint profiles_mood_check
  check (mood is null or char_length(mood) between 1 and 32);
