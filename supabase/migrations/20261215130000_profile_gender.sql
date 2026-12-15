-- Private Chat: store each partner's gender so copy can use she/he pronouns.
-- Paste into Supabase Dashboard → SQL Editor (or run it with the Supabase CLI).
-- Safe to re-run.

alter table public.profiles
  add column if not exists gender text;

alter table public.profiles drop constraint if exists profiles_gender_check;
alter table public.profiles add constraint profiles_gender_check
  check (gender is null or gender in ('male', 'female'));

-- Pick up a gender chosen at sign-up and stored in auth metadata.
update public.profiles p
set gender = u.raw_user_meta_data ->> 'gender'
from auth.users u
where u.id = p.id
  and p.gender is null
  and u.raw_user_meta_data ->> 'gender' in ('male', 'female');
