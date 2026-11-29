-- Security hardening (QA 2.4 to 2.8). Run after 202611290001. Idempotent.
--
--  * friend_requests: a receiver could rewrite sender_id/receiver_id while accepting.
--  * quiz_attempts: any score/total was accepted (leaderboard forgery, INT overflow denial of service).
--  * study_challenges_live: the answer key was readable by the opponent; non-friends could be challenged;
--    the time limit was never enforced.
--  * study rooms: owners could not remove members or delete messages.
--  * notifications: recipients could edit more than the read flag.
--  * companion_messages: user and assistant rows shared one timestamp, so order was nondeterministic.

-- 1. Friend requests ----------------------------------------------------------------------------
revoke update on public.friend_requests from authenticated;
grant update (status) on public.friend_requests to authenticated;
create or replace function public.guard_friend_request_update() returns trigger
language plpgsql set search_path = '' as $$
begin
 if new.sender_id is distinct from old.sender_id or new.receiver_id is distinct from old.receiver_id then
  raise exception 'A friend request cannot change its sender or receiver';
 end if;
 return new;
end $$;
drop trigger if exists guard_friend_request_update on public.friend_requests;
create trigger guard_friend_request_update before update on public.friend_requests
for each row execute function public.guard_friend_request_update();

create or replace function public.knoxia_are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.friend_requests f
  where f.status = 'accepted' and ((f.sender_id = a and f.receiver_id = b) or (f.sender_id = b and f.receiver_id = a)))
$$;
revoke all on function public.knoxia_are_friends(uuid, uuid) from public, anon;
grant execute on function public.knoxia_are_friends(uuid, uuid) to authenticated;

-- 2. Quiz attempts and leaderboard --------------------------------------------------------------
-- The score is still reported by the client (the questions and answer key live in the quiz row the user owns),
-- so true anti-cheat needs server-side grading. These limits remove the unbounded forgery: a score can never
-- exceed the number of questions the quiz really has, and attempts are rate limited.
alter table public.quiz_attempts add column if not exists recorded_at timestamptz not null default now();
alter table public.quiz_attempts drop constraint if exists quiz_attempts_total_cap;
alter table public.quiz_attempts add constraint quiz_attempts_total_cap check (total <= 200) not valid;
create index if not exists quiz_attempts_user_recorded on public.quiz_attempts(user_id, recorded_at desc);
create or replace function public.knoxia_check_quiz_attempt() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer; recent integer;
begin
 select case when jsonb_typeof(q.questions) = 'array' then jsonb_array_length(q.questions) else 0 end
  into n from public.quizzes q where q.id = new.quiz_id;
 if coalesce(n, 0) = 0 then raise exception 'This quiz has no questions'; end if;
 if new.total < 1 or new.total > n or new.score < 0 or new.score > new.total then
  raise exception 'Invalid quiz score';
 end if;
 select count(*) into recent from public.quiz_attempts a
  where a.user_id = new.user_id and a.recorded_at > now() - interval '1 hour';
 if recent >= 120 then raise exception 'Too many quiz attempts. Try again later.'; end if;
 return new;
end $$;
drop trigger if exists knoxia_check_quiz_attempt on public.quiz_attempts;
create trigger knoxia_check_quiz_attempt before insert on public.quiz_attempts
for each row execute function public.knoxia_check_quiz_attempt();

-- Same as 202611290001 (opt-out filter kept) with bigint math, and rows that break the limits are ignored,
-- so one bad row can no longer make the function fail for everybody.
create or replace function public.knoxia_leaderboard()
returns table (user_id uuid, display_name text, quiz_xp bigint, quizzes_completed bigint, quiz_average integer)
language sql stable security definer set search_path = '' as $$
 select p.id,
        coalesce(nullif(trim(p.full_name), ''), nullif(p.username, ''), 'Student')::text,
        (coalesce(sum(10::bigint + a.score::bigint), 0))::bigint,
        count(a.id)::bigint,
        case when count(a.id) = 0 then null
             else round(avg(100.0 * a.score / nullif(a.total, 0)))::integer end
 from public.profiles p
 join auth.users u on u.id = p.id
 left join public.quiz_attempts a on a.user_id = p.id and a.total between 1 and 200 and a.score between 0 and a.total
 where u.deleted_at is null
   and (p.show_on_leaderboard or p.id = (select auth.uid()))
 group by p.id, p.full_name, p.username;
$$;
revoke all on function public.knoxia_leaderboard() from public, anon;
grant execute on function public.knoxia_leaderboard() to authenticated;

-- 3. Challenges ---------------------------------------------------------------------------------
alter table public.study_challenges_live
 add column if not exists creator_started_at timestamptz,
 add column if not exists opponent_started_at timestamptz,
 add column if not exists question_count integer generated always as (jsonb_array_length(question_set)) stored;

-- Only friends can be challenged.
drop policy if exists "Challenge creator insert" on public.study_challenges_live;
create policy "Challenge creator insert" on public.study_challenges_live for insert to authenticated
 with check (creator_id = (select auth.uid()) and creator_score is null and opponent_score is null
             and public.knoxia_are_friends(creator_id, opponent_id));

-- The answer key (question_set) is no longer readable by clients. They read the other columns directly
-- and the questions, without answers, through get_study_challenge_questions().
revoke update on public.study_challenges_live from authenticated;
revoke select on public.study_challenges_live from authenticated;
grant select (id, creator_id, opponent_id, title, creator_score, opponent_score, created_at, difficulty,
              time_limit_minutes, creator_finished_at, opponent_finished_at, declined_at, question_count)
 on public.study_challenges_live to authenticated;

create or replace function public.get_study_challenge_questions(p_challenge_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.study_challenges_live%rowtype; q jsonb; started timestamptz; remaining integer;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into c from public.study_challenges_live where id = p_challenge_id for update;
 if not found or auth.uid() not in (c.creator_id, c.opponent_id) then raise exception 'Challenge not found'; end if;
 if c.declined_at is not null then raise exception 'This challenge was declined'; end if;
 if auth.uid() = c.creator_id then
  if c.creator_score is null and c.creator_started_at is null then
   update public.study_challenges_live set creator_started_at = now() where id = c.id;
   c.creator_started_at := now();
  end if;
  started := c.creator_started_at;
 else
  if c.opponent_score is null and c.opponent_started_at is null then
   update public.study_challenges_live set opponent_started_at = now() where id = c.id;
   c.opponent_started_at := now();
  end if;
  started := c.opponent_started_at;
 end if;
 -- Keep the [question, options, correct, explanation] shape but blank the key and the explanation.
 select coalesce(jsonb_agg(jsonb_build_array(t.e->0, t.e->1, 'null'::jsonb, 'null'::jsonb) order by t.ord), '[]'::jsonb)
  into q from jsonb_array_elements(c.question_set) with ordinality as t(e, ord);
 if c.time_limit_minutes > 0 and started is not null then
  remaining := greatest(0, ceil(extract(epoch from (started + make_interval(mins => c.time_limit_minutes) - now())))::integer);
 end if;
 return jsonb_build_object('questions', q, 'remaining_seconds', remaining);
end $$;
revoke all on function public.get_study_challenge_questions(uuid) from public, anon;
grant execute on function public.get_study_challenge_questions(uuid) to authenticated;

-- Same grading as 202611190002 plus the server-side time limit: an answer sheet that arrives after the
-- limit (20 s grace) is recorded as 0 instead of blocking the opponent forever.
create or replace function public.submit_study_challenge(p_challenge_id uuid, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.study_challenges_live%rowtype; n integer; i integer; score integer := 0; correct integer;
        chosen integer; mine text; started timestamptz; late boolean := false;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into c from public.study_challenges_live where id = p_challenge_id for update;
 if not found or auth.uid() not in (c.creator_id, c.opponent_id) then raise exception 'Challenge not found'; end if;
 if c.declined_at is not null then raise exception 'This challenge was declined'; end if;
 mine := case when auth.uid() = c.creator_id then 'creator' else 'opponent' end;
 if (mine = 'creator' and c.creator_score is not null) or (mine = 'opponent' and c.opponent_score is not null) then
  raise exception 'Already submitted';
 end if;
 n := jsonb_array_length(c.question_set);
 if jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) <> n then raise exception 'Invalid answers'; end if;
 for i in 0..n-1 loop
  if jsonb_typeof(p_answers->i) not in ('number', 'null') then raise exception 'Invalid answer type'; end if;
  if jsonb_typeof(p_answers->i) = 'number' and (p_answers->>i) !~ '^[0-3]$' then raise exception 'Invalid answer option'; end if;
  correct := (c.question_set->i->2)::integer;
  if jsonb_typeof(p_answers->i) = 'number' then
   chosen := (p_answers->>i)::integer;
   if chosen = correct then score := score + 1; end if;
  end if;
 end loop;
 started := case when mine = 'creator' then c.creator_started_at else c.opponent_started_at end;
 if c.time_limit_minutes > 0 and started is not null
    and now() > started + make_interval(mins => c.time_limit_minutes) + interval '20 seconds' then
  late := true; score := 0;
 end if;
 if mine = 'creator' then
  update public.study_challenges_live set creator_score = score, creator_finished_at = now() where id = c.id;
 else
  update public.study_challenges_live set opponent_score = score, opponent_finished_at = now() where id = c.id;
 end if;
 return jsonb_build_object('score', score, 'total', n, 'xp', 10 + score * 2, 'late', late);
end $$;
revoke all on function public.submit_study_challenge(uuid, jsonb) from public;
grant execute on function public.submit_study_challenge(uuid, jsonb) to authenticated;

-- 4. Study rooms: owners and admins can moderate -------------------------------------------------
drop policy if exists "Owner remove members" on public.study_room_members_live;
create policy "Owner remove members" on public.study_room_members_live for delete to authenticated
 using (public.knoxia_is_admin() or exists(select 1 from public.study_rooms_live r
        where r.id = room_id and r.owner_id = (select auth.uid())));
drop policy if exists "Owner moderate messages" on public.study_room_messages_live;
create policy "Owner moderate messages" on public.study_room_messages_live for delete to authenticated
 using (public.knoxia_is_admin() or exists(select 1 from public.study_rooms_live r
        where r.id = room_id and r.owner_id = (select auth.uid())));

-- 5. Notifications: recipients may only mark them read -------------------------------------------
revoke update on public.notifications from authenticated;
grant update (read, read_at) on public.notifications to authenticated;

-- 6. Knowl message order -------------------------------------------------------------------------
alter table public.companion_messages add column if not exists seq bigint generated always as identity;
create index if not exists companion_messages_seq on public.companion_messages(conversation_id, seq);
