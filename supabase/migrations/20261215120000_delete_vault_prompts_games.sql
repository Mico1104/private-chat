-- Private Chat: message deletion, the Vault & Love Notes, daily prompts, and
-- mini couple games.
-- Paste into Supabase Dashboard → SQL Editor (or run it with the Supabase CLI).
-- Safe to re-run.

-- 1. Deleting your own messages ---------------------------------------------

drop policy if exists "Users can delete their own messages" on public.messages;
create policy "Users can delete their own messages"
  on public.messages for delete
  to authenticated
  using ((select auth.uid()) = sender_id);

grant delete on public.messages to authenticated;

-- 2. Vault & Love Notes -----------------------------------------------------

create table if not exists public.vault_items (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid references public.profiles (id) on delete cascade,
  title text not null,
  body text,
  kind text not null default 'note',
  media_path text,
  media_mime text,
  media_duration_ms integer,
  trigger_label text,
  unlock_at timestamptz,
  unlocked_at timestamptz,
  unlocked_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.vault_items drop constraint if exists vault_items_title_check;
alter table public.vault_items add constraint vault_items_title_check
  check (char_length(title) between 1 and 80);

alter table public.vault_items drop constraint if exists vault_items_kind_check;
alter table public.vault_items add constraint vault_items_kind_check
  check (kind in ('note', 'image', 'video', 'audio'));

alter table public.vault_items drop constraint if exists vault_items_body_check;
alter table public.vault_items add constraint vault_items_body_check
  check (body is null or char_length(body) <= 4000);

alter table public.vault_items drop constraint if exists vault_items_trigger_check;
alter table public.vault_items add constraint vault_items_trigger_check
  check (trigger_label is null or char_length(trigger_label) between 1 and 80);

alter table public.vault_items drop constraint if exists vault_items_media_check;
alter table public.vault_items add constraint vault_items_media_check
  check (
    (kind = 'note' and media_path is null and body is not null)
    or (kind <> 'note' and media_path is not null)
  );

alter table public.vault_items drop constraint if exists vault_items_unlock_check;
alter table public.vault_items add constraint vault_items_unlock_check
  check (unlock_at is not null or trigger_label is not null);

create index if not exists vault_items_created_at_idx
  on public.vault_items (created_at desc);

create index if not exists vault_items_media_path_idx
  on public.vault_items (media_path)
  where media_path is not null;

alter table public.vault_items enable row level security;

drop policy if exists "Vault items are visible to sender and recipient" on public.vault_items;
create policy "Vault items are visible to sender and recipient"
  on public.vault_items for select
  to authenticated
  using (
    sender_id = (select auth.uid())
    or recipient_id is null
    or recipient_id = (select auth.uid())
  );

drop policy if exists "Users can seal their own vault items" on public.vault_items;
create policy "Users can seal their own vault items"
  on public.vault_items for insert
  to authenticated
  with check (sender_id = (select auth.uid()));

drop policy if exists "Users can delete their own vault items" on public.vault_items;
create policy "Users can delete their own vault items"
  on public.vault_items for delete
  to authenticated
  using (sender_id = (select auth.uid()));

grant select, insert, delete on public.vault_items to authenticated;

-- Unlocking is the only update path: the recipient (never the sender) can open
-- an item once its date has arrived, or right away when it is a "Open when…"
-- note. Returns true only when the item actually unlocked.
create or replace function public.unlock_vault_item(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  unlocked_id uuid;
begin
  update public.vault_items
  set unlocked_at = now(),
      unlocked_by = (select auth.uid())
  where id = p_id
    and sender_id <> (select auth.uid())
    and unlocked_at is null
    and (recipient_id is null or recipient_id = (select auth.uid()))
    and (
      trigger_label is not null
      or (unlock_at is not null and unlock_at <= now())
    )
  returning id into unlocked_id;

  return unlocked_id is not null;
end;
$$;

revoke all on function public.unlock_vault_item(uuid) from public, anon;
grant execute on function public.unlock_vault_item(uuid) to authenticated;

-- Vault media lives in the private `media` bucket. Recipients can only fetch a
-- signed URL after the item has been unlocked; senders can always preview.
drop policy if exists "Vault media is readable by sender or after unlock" on storage.objects;
create policy "Vault media is readable by sender or after unlock"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'media'
    and exists (
      select 1
      from public.vault_items v
      where v.media_path = storage.objects.name
        and (
          v.sender_id = (select auth.uid())
          or v.unlocked_at is not null
        )
    )
  );

-- 3. Daily couple prompts ---------------------------------------------------

create table if not exists public.prompt_answers (
  prompt_key text not null,
  prompt_text text not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  answer text not null,
  created_at timestamptz not null default now(),
  primary key (prompt_key, user_id)
);

alter table public.prompt_answers drop constraint if exists prompt_answers_key_check;
alter table public.prompt_answers add constraint prompt_answers_key_check
  check (char_length(prompt_key) between 1 and 40);

alter table public.prompt_answers drop constraint if exists prompt_answers_text_check;
alter table public.prompt_answers add constraint prompt_answers_text_check
  check (char_length(prompt_text) between 1 and 300);

alter table public.prompt_answers drop constraint if exists prompt_answers_answer_check;
alter table public.prompt_answers add constraint prompt_answers_answer_check
  check (char_length(answer) between 1 and 1000);

alter table public.prompt_answers enable row level security;

-- Answers stay private until every participant has answered the same prompt.
-- Security definer so the check can count rows the caller cannot read yet.
create or replace function public.prompt_answers_revealed(p_key text)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select count(*) >= 2
     and count(*) >= (select count(*) from public.profiles)
  from public.prompt_answers
  where prompt_key = p_key;
$$;

revoke all on function public.prompt_answers_revealed(text) from public, anon;
grant execute on function public.prompt_answers_revealed(text) to authenticated;

drop policy if exists "Prompt answers reveal after everyone answers" on public.prompt_answers;
create policy "Prompt answers reveal after everyone answers"
  on public.prompt_answers for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.prompt_answers_revealed(prompt_key)
  );

drop policy if exists "Users can answer prompts as themselves" on public.prompt_answers;
create policy "Users can answer prompts as themselves"
  on public.prompt_answers for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can change their own prompt answer" on public.prompt_answers;
create policy "Users can change their own prompt answer"
  on public.prompt_answers for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can remove their own prompt answer" on public.prompt_answers;
create policy "Users can remove their own prompt answer"
  on public.prompt_answers for delete
  to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.prompt_answers to authenticated;

-- 4. Mini couple games ------------------------------------------------------

create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  game text not null,
  state jsonb not null default '{}'::jsonb,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.game_sessions drop constraint if exists game_sessions_game_check;
alter table public.game_sessions add constraint game_sessions_game_check
  check (game in ('tic_tac_toe', 'would_you_rather'));

create index if not exists game_sessions_created_at_idx
  on public.game_sessions (created_at desc);

alter table public.game_sessions enable row level security;

drop policy if exists "Signed-in users can view games" on public.game_sessions;
create policy "Signed-in users can view games"
  on public.game_sessions for select
  to authenticated
  using (true);

drop policy if exists "Users can start games as themselves" on public.game_sessions;
create policy "Users can start games as themselves"
  on public.game_sessions for insert
  to authenticated
  with check (created_by = (select auth.uid()));

-- Both players take turns writing to the same row.
drop policy if exists "Players can update games" on public.game_sessions;
create policy "Players can update games"
  on public.game_sessions for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Creators can delete games" on public.game_sessions;
create policy "Creators can delete games"
  on public.game_sessions for delete
  to authenticated
  using (created_by = (select auth.uid()));

grant select, insert, update, delete on public.game_sessions to authenticated;

-- 5. Realtime ---------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'vault_items'
  ) then
    alter publication supabase_realtime add table public.vault_items;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'prompt_answers'
  ) then
    alter publication supabase_realtime add table public.prompt_answers;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'game_sessions'
  ) then
    alter publication supabase_realtime add table public.game_sessions;
  end if;
end $$;
