-- Daily Blackjack: initial schema.
--
-- Security model
--   * Every table has row-level security on, and the browser roles (anon, authenticated) get no
--     write access to anything. All game writes go through the `game` Edge Function, which runs the
--     rules engine and saves results with the service role through the functions below.
--   * The browser can read only the two leaderboard views (and, through them, public profile fields).
--   * The shoe (the hidden order of the cards) is never readable by players.
--
-- Wallet writes are compare-and-swap: a save names the balances it expects to replace and fails
-- if they changed in the meantime, so double-clicks or parallel requests can't pay out twice.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  username          text,
  bank              bigint not null default 0 check (bank >= 0),
  peak_bank         bigint not null default 0 check (peak_bank >= 0),
  peak_reached_at   timestamptz,
  best_round_profit bigint not null default 0,
  rounds_played     integer not null default 0,
  created_at        timestamptz not null default now(),
  constraint username_format check (username ~ '^[A-Za-z0-9_]{3,20}$')
);

-- Usernames are unique regardless of case.
create unique index profiles_username_key on public.profiles (lower(username));
create index profiles_peak_bank_idx on public.profiles (peak_bank desc);
create index profiles_bank_idx on public.profiles (bank desc);

-- One row per player per UTC day, created on the first deal of the day.
create table public.daily_wallets (
  user_id           uuid not null references public.profiles (id) on delete cascade,
  day               date not null,
  credits_remaining integer not null default 100 check (credits_remaining between 0 and 100),
  primary key (user_id, day)
);

-- Each player's shoe carries over between rounds until the cut card comes out.
create table public.shoes (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  state      jsonb not null,
  updated_at timestamptz not null default now()
);

-- Every round ever dealt. `state` is the engine's RoundState without the shoe.
create table public.rounds (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  day           date not null,
  status        text not null check (status in ('active', 'settled')),
  version       integer not null default 0,
  state         jsonb not null,
  bet           integer not null check (bet > 0),
  wagered_daily bigint not null default 0,
  wagered_bank  bigint not null default 0,
  returned      bigint not null default 0,
  created_at    timestamptz not null default now(),
  settled_at    timestamptz
);

-- A player can have only one round in progress.
create unique index rounds_one_active_per_user on public.rounds (user_id) where status = 'active';
create index rounds_user_created_idx on public.rounds (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.daily_wallets enable row level security;
alter table public.shoes enable row level security;
alter table public.rounds enable row level security;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

revoke all on public.profiles, public.daily_wallets, public.shoes, public.rounds from anon, authenticated;
grant all on public.profiles, public.daily_wallets, public.shoes, public.rounds to service_role;

-- Profiles are public once a username is chosen (needed by the leaderboard views below).
grant select on public.profiles to anon, authenticated;
create policy "Profiles with a username are public"
  on public.profiles for select
  to anon, authenticated
  using (username is not null);

-- ---------------------------------------------------------------------------
-- New users get a profile automatically
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Game functions (service role only)
-- ---------------------------------------------------------------------------

-- The game day rolls over at midnight UTC for everyone.
create function public.utc_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'utc')::date;
$$;

-- Everything the Edge Function needs to handle a request, in one call.
create function public.get_player(p_user uuid)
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
      'rounds_played', p.rounds_played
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

-- Replaces the player's bank and daily credits, but only if they still hold the expected values.
-- Also tracks the all-time peak bank.
create function public.swap_wallet(
  p_user uuid,
  p_day date,
  p_expected_bank bigint,
  p_expected_daily integer,
  p_wallet jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_bank  bigint  := (p_wallet ->> 'bank')::bigint;
  v_daily integer := (p_wallet ->> 'daily')::integer;
begin
  update public.profiles
     set bank = v_bank,
         peak_bank = greatest(peak_bank, v_bank),
         peak_reached_at = case when v_bank > peak_bank then now() else peak_reached_at end
   where id = p_user and bank = p_expected_bank;
  if not found then
    raise exception 'Bank changed during the request' using errcode = '40001';
  end if;

  update public.daily_wallets
     set credits_remaining = v_daily
   where user_id = p_user and day = p_day and credits_remaining = p_expected_daily;
  if not found then
    raise exception 'Daily credits changed during the request' using errcode = '40001';
  end if;
end;
$$;

create function public.save_shoe(p_user uuid, p_shoe jsonb)
returns void
language sql
set search_path = ''
as $$
  insert into public.shoes (user_id, state, updated_at)
  values (p_user, p_shoe, now())
  on conflict (user_id) do update set state = excluded.state, updated_at = excluded.updated_at;
$$;

-- Saves a newly dealt round. `p_state` is the full engine RoundState, shoe included.
-- The round may already be settled (a blackjack on the deal).
create function public.start_round(
  p_user uuid,
  p_expected_bank bigint,
  p_expected_daily integer,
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
begin
  insert into public.daily_wallets (user_id, day) values (p_user, v_day) on conflict do nothing;
  perform public.swap_wallet(p_user, v_day, p_expected_bank, p_expected_daily, p_state -> 'wallet');
  perform public.save_shoe(p_user, p_state -> 'shoe');

  insert into public.rounds (user_id, day, status, state, bet, wagered_daily, wagered_bank, returned, settled_at)
  values (
    p_user,
    v_day,
    case when v_settled then 'settled' else 'active' end,
    p_state - 'shoe',
    (p_state -> 'hands' -> 0 ->> 'bet')::integer,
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

-- Saves the result of one player action on the active round.
-- Fails if another request already moved the round on (version mismatch).
create function public.advance_round(
  p_user uuid,
  p_round_id uuid,
  p_expected_version integer,
  p_state jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_old     public.rounds;
  v_round   public.rounds;
  v_settled boolean := p_state ->> 'phase' = 'settled';
begin
  select * into v_old
    from public.rounds
   where id = p_round_id and user_id = p_user and status = 'active'
   for update;
  if not found then
    raise exception 'No active round with that id' using errcode = 'P0002';
  end if;
  if v_old.version <> p_expected_version then
    raise exception 'Round changed during the request' using errcode = '40001';
  end if;

  -- The previous state holds the balances this save is replacing.
  perform public.swap_wallet(
    p_user,
    v_old.day,
    (v_old.state -> 'wallet' ->> 'bank')::bigint,
    (v_old.state -> 'wallet' ->> 'daily')::integer,
    p_state -> 'wallet'
  );
  perform public.save_shoe(p_user, p_state -> 'shoe');

  update public.rounds
     set state = p_state - 'shoe',
         version = version + 1,
         status = case when v_settled then 'settled' else 'active' end,
         wagered_daily = (p_state -> 'wagered' ->> 'fromDaily')::bigint,
         wagered_bank = (p_state -> 'wagered' ->> 'fromBank')::bigint,
         returned = (p_state ->> 'returned')::bigint,
         settled_at = case when v_settled then now() end
   where id = p_round_id
  returning * into v_round;

  if v_settled then
    perform public.record_settlement(p_user, v_round);
  end if;
  return jsonb_build_object('id', v_round.id, 'version', v_round.version);
end;
$$;

-- Lifetime stats, updated when a round ends.
create function public.record_settlement(p_user uuid, p_round public.rounds)
returns void
language sql
set search_path = ''
as $$
  update public.profiles
     set rounds_played = rounds_played + 1,
         best_round_profit = greatest(
           best_round_profit,
           p_round.returned - p_round.wagered_daily - p_round.wagered_bank
         )
   where id = p_user;
$$;

-- Only the Edge Function (service role) may call the game functions.
revoke execute on function
  public.handle_new_user(),
  public.utc_today(),
  public.get_player(uuid),
  public.swap_wallet(uuid, date, bigint, integer, jsonb),
  public.save_shoe(uuid, jsonb),
  public.start_round(uuid, bigint, integer, jsonb),
  public.advance_round(uuid, uuid, integer, jsonb),
  public.record_settlement(uuid, public.rounds)
from public, anon, authenticated;

grant execute on function
  public.utc_today(),
  public.get_player(uuid),
  public.swap_wallet(uuid, date, bigint, integer, jsonb),
  public.save_shoe(uuid, jsonb),
  public.start_round(uuid, bigint, integer, jsonb),
  public.advance_round(uuid, uuid, integer, jsonb),
  public.record_settlement(uuid, public.rounds)
to service_role;

-- ---------------------------------------------------------------------------
-- Leaderboards (readable by everyone)
-- ---------------------------------------------------------------------------

-- The highest bank each player has ever reached. Ties go to whoever got there first.
create view public.leaderboard_all_time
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
where p.username is not null and p.peak_bank > 0;

-- Who is holding the biggest bank right now.
create view public.leaderboard_current
with (security_invoker = true)
as
select
  rank() over (order by p.bank desc) as rank,
  p.username,
  p.bank,
  p.peak_bank,
  p.rounds_played
from public.profiles p
where p.username is not null and p.bank > 0;

grant select on public.leaderboard_all_time, public.leaderboard_current to anon, authenticated;
