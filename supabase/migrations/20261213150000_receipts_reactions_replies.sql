-- Private Chat: read receipts, reactions, and replies.
-- Paste into Supabase Dashboard → SQL Editor (or run it with the Supabase CLI).
-- Safe to re-run.

-- 1. Replies ---------------------------------------------------------------

alter table public.messages
  add column if not exists reply_to_id uuid references public.messages (id) on delete set null;

-- 2. Read receipts ----------------------------------------------------------

create table if not exists public.message_reads (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

alter table public.message_reads enable row level security;

drop policy if exists "Signed-in users can view read receipts" on public.message_reads;
create policy "Signed-in users can view read receipts"
  on public.message_reads for select
  to authenticated
  using (true);

drop policy if exists "Users can mark messages as read for themselves" on public.message_reads;
create policy "Users can mark messages as read for themselves"
  on public.message_reads for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

grant select, insert on public.message_reads to authenticated;

-- 3. Reactions --------------------------------------------------------------

create table if not exists public.message_reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

alter table public.message_reactions enable row level security;

drop policy if exists "Signed-in users can view reactions" on public.message_reactions;
create policy "Signed-in users can view reactions"
  on public.message_reactions for select
  to authenticated
  using (true);

drop policy if exists "Users can add their own reactions" on public.message_reactions;
create policy "Users can add their own reactions"
  on public.message_reactions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can change their own reactions" on public.message_reactions;
create policy "Users can change their own reactions"
  on public.message_reactions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can remove their own reactions" on public.message_reactions;
create policy "Users can remove their own reactions"
  on public.message_reactions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.message_reactions to authenticated;

-- 4. Realtime ---------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_reads'
  ) then
    alter publication supabase_realtime add table public.message_reads;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_reactions'
  ) then
    alter publication supabase_realtime add table public.message_reactions;
  end if;
end $$;
