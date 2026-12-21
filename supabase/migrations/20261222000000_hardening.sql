-- Fixes from a bug hunt: tighter read access, safer deals, bigger bets, saner names,
-- and a way to clear a stuck round.

-- ---------------------------------------------------------------------------
-- Read access: only what the leaderboards need
-- ---------------------------------------------------------------------------

-- Visible profiles were readable column-for-column, which exposed each player's account id,
-- sign-up time and internal fields. The leaderboard views (security_invoker) only need these.
-- `hidden` is included because the row policy and the views filter on it; only visible rows are
-- readable, so it is always false to the browser.
revoke select on public.profiles from anon, authenticated;
grant select (username, bank, peak_bank, peak_reached_at, best_round_profit, rounds_played, hidden)
  on public.profiles to anon, authenticated;

-- The views picked up the project's default privileges (TRUNCATE, TRIGGER, ...) on top of SELECT.
revoke all on public.leaderboard_all_time, public.leaderboard_current from anon, authenticated;
grant select on public.leaderboard_all_time, public.leaderboard_current to anon, authenticated;

-- New tables and views must opt in to being readable, instead of inheriting broad grants.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Names must have at least one letter or digit ("___" showed up blank on the boards)
-- ---------------------------------------------------------------------------

alter table public.profiles
  add constraint username_has_alnum check (username ~ '[A-Za-z0-9]');

-- ---------------------------------------------------------------------------
-- Bets: the bank is bigint, so the bet column must be too (bets over 2^31 failed with a 500)
-- ---------------------------------------------------------------------------

alter table public.rounds alter column bet type bigint;

-- A round can be voided by hand if it ever gets stuck (see `void_round` below).
alter table public.rounds drop constraint rounds_status_check;
alter table public.rounds add constraint rounds_status_check check (status in ('active', 'settled', 'void'));

-- ---------------------------------------------------------------------------
-- Deals also check the shoe, so a slow request can't rewind it
-- ---------------------------------------------------------------------------
-- The wallet check alone missed one case: another round dealt and pushed in between, leaving the
-- balances where they were, and the slow request then saved an older shoe and replayed its cards.

-- The old four-argument version stays for now, so the game keeps working whichever of this
-- migration and the new game function goes live first. Drop it in a later migration.

create function public.start_round(
  p_user uuid,
  p_expected_bank bigint,
  p_expected_daily integer,
  p_expected_shoe_position integer,
  p_state jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_day     date    := public.utc_today();
  v_settled boolean := p_state ->> 'phase' = 'settled';
  v_round   public.rounds;
  v_shoe_position integer;
begin
  -- The shoe the request read (null if the player had none) must still be the saved one.
  select (s.state ->> 'position')::integer into v_shoe_position
    from public.shoes s where s.user_id = p_user for update;
  if v_shoe_position is distinct from p_expected_shoe_position then
    raise exception 'Shoe changed during the request' using errcode = '40001';
  end if;

  insert into public.daily_wallets (user_id, day) values (p_user, v_day) on conflict do nothing;
  perform public.swap_wallet(p_user, v_day, p_expected_bank, p_expected_daily, p_state -> 'wallet');
  perform public.save_shoe(p_user, p_state -> 'shoe');

  insert into public.rounds (user_id, day, status, state, bet, wagered_daily, wagered_bank, returned, settled_at)
  values (
    p_user,
    v_day,
    case when v_settled then 'settled' else 'active' end,
    p_state - 'shoe',
    (p_state -> 'hands' -> 0 ->> 'bet')::bigint,
    (p_state -> 'wagered' ->> 'fromDaily')::bigint,
    (p_state -> 'wagered' ->> 'fromBank')::bigint,
    (p_state ->> 'returned')::bigint,
    case when v_settled then now() end
  )
  returning * into v_round;

  if v_settled then
    perform public.record_settlement(p_user, v_round);
  end if;
  return jsonb_build_object('id', v_round.id, 'version', v_round.version);
end;
$$;

-- ---------------------------------------------------------------------------
-- Clearing a stuck round (run by hand from the SQL editor)
-- ---------------------------------------------------------------------------
-- If a player's bank or daily row is edited while a round is in progress, every move on that round
-- fails its balance check. This voids the round and gives back everything staked on it, to the bank.
--   select public.void_round(id) from public.profiles where lower(username) = lower('SomeName');

create function public.void_round(p_user uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_round public.rounds;
begin
  select * into v_round from public.rounds where user_id = p_user and status = 'active' for update;
  if not found then
    raise exception 'That player has no round in progress' using errcode = 'P0002';
  end if;
  update public.rounds set status = 'void', settled_at = now() where id = v_round.id;
  update public.profiles
     set bank = bank + v_round.wagered_daily + v_round.wagered_bank
   where id = p_user;
end;
$$;

revoke execute on function
  public.start_round(uuid, bigint, integer, integer, jsonb),
  public.void_round(uuid)
from public, anon, authenticated;

grant execute on function public.start_round(uuid, bigint, integer, integer, jsonb) to service_role;

-- The old version, until the new game function is deployed: same as before but with a bigint bet.
create or replace function public.start_round(
  p_user uuid,
  p_expected_bank bigint,
  p_expected_daily integer,
  p_state jsonb
)
returns jsonb
language sql
set search_path = ''
as $$
  select public.start_round(
    p_user,
    p_expected_bank,
    p_expected_daily,
    (select (s.state ->> 'position')::integer from public.shoes s where s.user_id = p_user),
    p_state
  );
$$;
