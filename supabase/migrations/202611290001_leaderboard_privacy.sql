-- "Appear on leaderboards" (Settings > Privacy) was saved in the browser and did nothing.
-- It now lives on the profile row, and both leaderboard functions honour it on the server.
-- A person who opted out still sees their own row, so their own results never disappear from their view.
alter table public.profiles
  add column if not exists show_on_leaderboard boolean not null default true;

-- Quiz XP leaderboard. Same as 202611170002_real_leaderboard.sql plus the opt-out filter.
create or replace function public.knoxia_leaderboard()
returns table (
  user_id uuid,
  display_name text,
  quiz_xp bigint,
  quizzes_completed bigint,
  quiz_average integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id,
         coalesce(nullif(trim(p.full_name), ''), nullif(p.username, ''), 'Student')::text,
         (coalesce(sum(10 + a.score), 0))::bigint,
         count(a.id)::bigint,
         case when count(a.id) = 0 then null
              else round(avg(100.0 * a.score / nullif(a.total, 0)))::integer
         end
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.quiz_attempts a on a.user_id = p.id and a.total > 0
  where u.deleted_at is null
    and (p.show_on_leaderboard or p.id = (select auth.uid()))
  group by p.id, p.full_name, p.username;
$$;
revoke all on function public.knoxia_leaderboard() from public, anon;
grant execute on function public.knoxia_leaderboard() to authenticated;

-- Challenge leaderboard. Same as 202611190001_challenge_upgrades.sql plus the opt-out filter.
create or replace function public.knoxia_challenge_leaderboard()
returns table(user_id uuid,display_name text,played bigint,wins bigint,draws bigint,challenge_xp bigint,accuracy numeric)
language sql security definer set search_path=public,pg_temp stable as $$
 with attempts as (
  select creator_id as uid,creator_score as score,opponent_score as other,jsonb_array_length(question_set) as total from public.study_challenges_live where creator_score is not null
  union all
  select opponent_id,opponent_score,creator_score,jsonb_array_length(question_set) from public.study_challenges_live where opponent_score is not null
 ), agg as (
  select uid,count(*) played,count(*) filter(where other is not null and score>other) wins,count(*) filter(where other is not null and score=other) draws,
   sum(10+score*2+case when other is not null and score>other then 20 when other is not null and score=other then 10 else 0 end)::bigint xp,
   round(100.0*sum(score)/nullif(sum(total),0),1) acc from attempts group by uid
 )
 select a.uid,coalesce(p.display_name,p.username,'Student')::text,a.played,a.wins,a.draws,a.xp,a.acc
 from agg a left join public.profiles p on p.id=a.uid
 where coalesce(p.show_on_leaderboard,true) or a.uid=(select auth.uid())
 order by a.xp desc,a.wins desc;
$$;
revoke all on function public.knoxia_challenge_leaderboard() from public;
grant execute on function public.knoxia_challenge_leaderboard() to authenticated;
