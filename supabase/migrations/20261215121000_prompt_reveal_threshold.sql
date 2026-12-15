-- Private Chat: reveal daily prompt answers as soon as both partners answer.
-- A third profile should not keep a couple's answers sealed forever.
-- Paste into Supabase Dashboard → SQL Editor (or run it with the Supabase CLI).
-- Safe to re-run.

create or replace function public.prompt_answers_revealed(p_key text)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select count(*) >= 2
  from public.prompt_answers
  where prompt_key = p_key;
$$;

revoke all on function public.prompt_answers_revealed(text) from public, anon;
grant execute on function public.prompt_answers_revealed(text) to authenticated;
