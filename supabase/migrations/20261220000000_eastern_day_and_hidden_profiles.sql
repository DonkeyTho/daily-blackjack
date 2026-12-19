-- Daily Blackjack: the game day follows US Eastern time, and moderators can hide a profile.

-- ---------------------------------------------------------------------------
-- The game day rolls over at midnight US Eastern time (America/New_York, so it follows
-- daylight saving: 05:00 UTC in winter, 04:00 UTC in summer).
-- The function keeps its first name so the functions that call it don't need redefining.
-- ---------------------------------------------------------------------------

create or replace function public.utc_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/New_York')::date;
$$;

comment on function public.utc_today() is
  'The current game day: today''s date in America/New_York. (Named when the day rolled over at midnight UTC.)';

-- ---------------------------------------------------------------------------
-- Moderation: a hidden profile can still play, but it never appears on a leaderboard and its
-- row is no longer readable by the public. Set it from the Supabase table editor or SQL:
--   update public.profiles set hidden = true where lower(username) = lower('BadName');
-- ---------------------------------------------------------------------------

alter table public.profiles add column hidden boolean not null default false;

drop policy "Profiles with a username are public" on public.profiles;
create policy "Visible profiles with a username are public"
  on public.profiles for select
  to anon, authenticated
  using (username is not null and not hidden);

create or replace view public.leaderboard_all_time
with (security_invoker = true)
as
select
  rank() over (order by p.peak_bank desc, p.peak_reached_at asc) as rank,
  p.username,
  p.peak_bank,
  p.peak_reached_at,
  p.best_round_profit,
  p.rounds_played
from public.profiles p
where p.username is not null and p.peak_bank > 0 and not p.hidden;

create or replace view public.leaderboard_current
with (security_invoker = true)
as
select
  rank() over (order by p.bank desc) as rank,
  p.username,
  p.bank,
  p.peak_bank,
  p.rounds_played
from public.profiles p
where p.username is not null and p.bank > 0 and not p.hidden;
