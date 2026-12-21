-- Daily streaks: how many game days (midnight to midnight, New York time) in a row a player has
-- placed at least one bet. Kept up to date by a trigger whenever a round is dealt.

alter table public.profiles
  add column streak_days     integer not null default 0 check (streak_days >= 0),
  add column streak_last_day date,
  add column best_streak     integer not null default 0 check (best_streak >= 0);

-- ---------------------------------------------------------------------------
-- Every new round counts for its game day
-- ---------------------------------------------------------------------------

create function public.bump_streak()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.profiles p
     set streak_days = case
           when p.streak_last_day = new.day then p.streak_days         -- already played today
           when p.streak_last_day = new.day - 1 then p.streak_days + 1 -- played yesterday: keep going
           else 1                                                       -- first day, or the streak broke
         end,
         streak_last_day = greatest(new.day, coalesce(p.streak_last_day, new.day)),
         best_streak = greatest(
           p.best_streak,
           case
             when p.streak_last_day = new.day then p.streak_days
             when p.streak_last_day = new.day - 1 then p.streak_days + 1
             else 1
           end
         )
   where p.id = new.user_id;
  return null;
end;
$$;

create trigger rounds_bump_streak
  after insert on public.rounds
  for each row execute function public.bump_streak();

revoke execute on function public.bump_streak() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Streaks so far, worked out from the rounds already played
-- ---------------------------------------------------------------------------
-- Days in a row form a run when day minus its position in the player's list of days is constant.

with days as (
  select distinct user_id, day from public.rounds
),
runs as (
  select user_id, day, day - (row_number() over (partition by user_id order by day))::integer as run
  from days
),
run_lengths as (
  select user_id, run, count(*)::integer as length, max(day) as last_day
  from runs
  group by user_id, run
),
latest as (
  select distinct on (user_id) user_id, length, last_day
  from run_lengths
  order by user_id, last_day desc
)
update public.profiles p
   set streak_days = l.length,
       streak_last_day = l.last_day,
       best_streak = (select max(r.length) from run_lengths r where r.user_id = p.id)
  from latest l
 where l.user_id = p.id;

-- ---------------------------------------------------------------------------
-- The game function reads the streak with the rest of the player
-- ---------------------------------------------------------------------------
-- `streak_days` is what is stored; the handler shows 0 once a day has been missed.

create or replace function public.get_player(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'profile', jsonb_build_object(
      'username', p.username,
      'bank', p.bank,
      'peak_bank', p.peak_bank,
      'peak_reached_at', p.peak_reached_at,
      'best_round_profit', p.best_round_profit,
      'rounds_played', p.rounds_played,
      'streak_days', p.streak_days,
      'streak_last_day', p.streak_last_day,
      'best_streak', p.best_streak
    ),
    'day', public.utc_today(),
    'daily', coalesce(
      (select w.credits_remaining from public.daily_wallets w where w.user_id = p.id and w.day = public.utc_today()),
      100
    ),
    'shoe', (select s.state from public.shoes s where s.user_id = p.id),
    'round', (
      select jsonb_build_object('id', r.id, 'version', r.version, 'day', r.day, 'state', r.state)
      from public.rounds r
      where r.user_id = p.id and r.status = 'active'
    )
  )
  from public.profiles p
  where p.id = p_user;
$$;
