-- Private Chat: voice notes, media sharing, and view-once photos.
-- Paste into Supabase Dashboard → SQL Editor (or run it with the Supabase CLI).
-- Safe to re-run.

-- 0. Reconcile an earlier chat-media experiment ------------------------------
-- This app previously shipped a partial implementation using a `chat-media`
-- bucket, a `duration_seconds` column, and a permissive UPDATE policy on
-- messages. Replace it with the design below.

drop policy if exists "Participants can read chat media" on storage.objects;
drop policy if exists "Participants can delete chat media" on storage.objects;
drop policy if exists "Users can upload their own chat media" on storage.objects;
drop policy if exists "Recipients can open view-once messages" on public.messages;

-- The legacy empty `chat-media` bucket can only be removed through the Storage
-- API, so leave it unused if it still exists.

alter table public.messages add column if not exists media_duration_ms integer;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'messages'
      and column_name = 'duration_seconds'
  ) then
    update public.messages
    set media_duration_ms = round(duration_seconds * 1000)::integer
    where duration_seconds is not null and media_duration_ms is null;

    alter table public.messages drop column duration_seconds;
  end if;
end $$;

-- Media messages store an empty string, so content stays NOT NULL.
alter table public.messages alter column content set not null;

-- 1. Message media columns --------------------------------------------------

alter table public.messages
  add column if not exists kind text not null default 'text',
  add column if not exists media_path text,
  add column if not exists media_mime text,
  add column if not exists view_once boolean not null default false,
  add column if not exists viewed_at timestamptz,
  add column if not exists viewed_by uuid references public.profiles (id) on delete set null;

alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages add constraint messages_kind_check
  check (kind in ('text', 'image', 'video', 'audio'));

-- Media messages carry their payload in Storage, so their text content may be empty.
alter table public.messages drop constraint if exists messages_content_check;
alter table public.messages add constraint messages_content_check
  check (char_length(content) <= 4000 and (char_length(content) >= 1 or media_path is not null));

alter table public.messages drop constraint if exists messages_media_check;
alter table public.messages add constraint messages_media_check
  check ((kind = 'text' and media_path is null) or (kind <> 'text' and media_path is not null));

alter table public.messages drop constraint if exists messages_view_once_check;
alter table public.messages add constraint messages_view_once_check
  check (not view_once or kind = 'image');

-- Storage policies look media objects up by their message path.
create index if not exists messages_media_path_idx
  on public.messages (media_path)
  where media_path is not null;

-- 2. Opening a view-once message --------------------------------------------

-- Marks the message as opened exactly once, atomically, and only by a
-- recipient (never the sender). The client then deletes the stored object.
create or replace function public.mark_view_once_opened(p_message_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.messages
  set viewed_at = now(),
      viewed_by = (select auth.uid())
  where id = p_message_id
    and view_once
    and sender_id <> (select auth.uid())
    and viewed_at is null;
$$;

revoke all on function public.mark_view_once_opened(uuid) from public, anon;
grant execute on function public.mark_view_once_opened(uuid) to authenticated;

-- 3. Private media bucket ---------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 52428800, array['image/*', 'video/*', 'audio/*'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Reads: the sender always; recipients for regular media; view-once media only
-- until it has been opened.
drop policy if exists "Chat media is readable by signed-in users" on storage.objects;
create policy "Chat media is readable by signed-in users"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'media'
    and exists (
      select 1
      from public.messages m
      where m.media_path = storage.objects.name
        and (
          m.sender_id = (select auth.uid())
          or not m.view_once
          or m.viewed_by is null
        )
    )
  );

drop policy if exists "Users can upload their own chat media" on storage.objects;
create policy "Users can upload their own chat media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Deletes: uploaders can clean up their own files; a recipient can delete a
-- view-once photo once they have opened it.
drop policy if exists "Chat media can be deleted by its sender or viewer" on storage.objects;
create policy "Chat media can be deleted by its sender or viewer"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'media'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1
        from public.messages m
        where m.media_path = storage.objects.name
          and m.view_once
          and m.viewed_by = (select auth.uid())
      )
    )
  );
