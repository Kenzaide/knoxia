-- Per-user rate limiting for AI Edge Functions (generate-quiz, generate-flashcards, generate-challenge, study-companion).
-- The functions call public.knoxia_ai_rate_check() with the caller's JWT. Clients have no direct table access.
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  fn text not null check (length(fn) between 1 and 64),
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_fn_time_idx on public.ai_usage (user_id, fn, created_at desc);
alter table public.ai_usage enable row level security;
-- Intentionally no policies: only the security-definer function below reads or writes this table.

create or replace function public.knoxia_ai_rate_check(p_fn text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  used int;
begin
  if uid is null then return false; end if;
  if p_fn is null or length(p_fn) not between 1 and 64 then return false; end if;
  if p_limit is null or p_limit not between 1 and 1000 then return false; end if;
  if p_window_seconds is null or p_window_seconds not between 1 and 86400 then return false; end if;

  -- Keep the table small: drop this user's rows older than a day.
  delete from public.ai_usage where user_id = uid and created_at < now() - interval '1 day';

  select count(*) into used from public.ai_usage
   where user_id = uid and fn = p_fn and created_at > now() - make_interval(secs => p_window_seconds);
  if used >= p_limit then return false; end if;

  insert into public.ai_usage (user_id, fn) values (uid, p_fn);
  return true;
end
$$;
revoke all on function public.knoxia_ai_rate_check(text, int, int) from public, anon;
grant execute on function public.knoxia_ai_rate_check(text, int, int) to authenticated;
