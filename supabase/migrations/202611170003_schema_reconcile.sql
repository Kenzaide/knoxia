-- Schema reconcile. Sorts right after the foundation so that every later migration sees the schema
-- the app actually uses. It is idempotent and safe to run on a database that was patched by hand.
--
-- Fixes (QA 2.1, 2.2, 2.3):
--  * profiles.display_name is used by the app and by the leaderboard functions, but no migration created it.
--  * notifications was defined twice with different shapes; the second definition was a no-op, so
--    every notification trigger failed on a fresh database. This brings the table to the shape the
--    triggers and the app use, keeps the legacy columns nullable, and adds the unique event_key the
--    triggers' ON CONFLICT clause needs.
--  * The private storage bucket the app really uses ("learning-materials") had no migration.

-- 1. profiles.display_name ---------------------------------------------------------------------
alter table public.profiles add column if not exists display_name text;
update public.profiles set display_name = nullif(trim(full_name), '') where display_name is null;
alter table public.profiles drop constraint if exists profiles_display_name_length;
alter table public.profiles add constraint profiles_display_name_length
  check (display_name is null or char_length(display_name) <= 120);

create or replace function public.create_knoxia_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 insert into public.profiles(id, username, full_name, display_name)
 values (new.id, null, coalesce(new.raw_user_meta_data->>'full_name', ''),
         nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), ''))
 on conflict (id) do nothing;
 return new;
end $$;

-- 2. notifications: one shape ------------------------------------------------------------------
alter table public.notifications
 add column if not exists actor_id uuid references auth.users(id) on delete set null,
 add column if not exists event_key text,
 add column if not exists title text not null default '',
 add column if not exists description text not null default '',
 add column if not exists target_path text not null default '/notifications',
 add column if not exists read boolean not null default false;
-- Legacy columns from the foundation definition stay, but must not block trigger inserts.
alter table public.notifications alter column kind drop not null;
alter table public.notifications alter column kind set default 'event';
update public.notifications set read = true where read_at is not null and read = false;
create unique index if not exists notifications_event_key_unique on public.notifications(event_key);

-- 3. Private bucket used by src/lib/learningApi.js ----------------------------------------------
insert into storage.buckets(id, name, public, file_size_limit)
values ('learning-materials', 'learning-materials', false, 26214400)
on conflict (id) do nothing;
drop policy if exists "learning materials owner insert" on storage.objects;
create policy "learning materials owner insert" on storage.objects for insert to authenticated
 with check (bucket_id = 'learning-materials' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "learning materials owner read" on storage.objects;
create policy "learning materials owner read" on storage.objects for select to authenticated
 using (bucket_id = 'learning-materials' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "learning materials owner delete" on storage.objects;
create policy "learning materials owner delete" on storage.objects for delete to authenticated
 using (bucket_id = 'learning-materials' and (storage.foldername(name))[1] = (select auth.uid())::text);
