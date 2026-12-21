// The SQL migrations, tested directly: tables, constraints, game functions, leaderboards and access rules.
import type { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import { applyAction, parseCard, stackedShoe, startRound, type RoundState } from '../functions/_shared/engine/index.ts';
import type { PlayerRecord } from '../functions/game/store.ts';
import { createTestDb, createUser } from './pglite.ts';

let db: PGlite;

beforeEach(async () => {
  db = await createTestDb();
});

const newUser = (username: string | null = 'player1', bank = 0) => createUser(db, username, bank);

async function getPlayer(id: string): Promise<PlayerRecord> {
  const { rows } = await db.query<{ p: PlayerRecord }>('select public.get_player($1) as p', [id]);
  return rows[0]!.p;
}

const cards = (codes: string) => codes.split(' ').map(parseCard);

async function saveStart(id: string, state: RoundState, expected: { bank: number; daily: number }) {
  const { rows } = await db.query<{ r: { id: string; version: number } }>(
    // Dealt from whatever shoe is saved now, as the game function does.
    "select public.start_round($1, $2, $3, (select (s.state ->> 'position')::integer from public.shoes s where s.user_id = $1), $4) as r",
    [id, expected.bank, expected.daily, JSON.stringify(state)],
  );
  return rows[0]!.r;
}

async function saveAdvance(id: string, roundId: string, version: number, state: RoundState) {
  const { rows } = await db.query<{ r: { id: string; version: number } }>(
    'select public.advance_round($1, $2, $3, $4) as r',
    [id, roundId, version, JSON.stringify(state)],
  );
  return rows[0]!.r;
}

describe('profiles', () => {
  it('are created automatically for new auth users', async () => {
    const id = await newUser(null);
    const player = await getPlayer(id);
    expect(player.profile).toMatchObject({ username: null, bank: 0, peak_bank: 0, rounds_played: 0 });
    expect(player.daily).toBe(100);
    expect(player.round).toBeNull();
    expect(player.shoe).toBeNull();
  });

  it('enforce the username format and case-insensitive uniqueness', async () => {
    await newUser('Ace_High');
    await expect(newUser('ace_high')).rejects.toThrow(/duplicate key/);
    await expect(newUser('no spaces')).rejects.toThrow(/username_format/);
    await expect(newUser('ab')).rejects.toThrow(/username_format/);
  });

  it('treat look-alike usernames as the same name', async () => {
    await newUser('Donk');
    for (const name of ['D0nk', 'd0n_k', 'DONK_', 'Do_n_k']) {
      await expect(newUser(name), name).rejects.toThrow(/duplicate key/);
    }
    await newUser('Lucky_1');
    await expect(newUser('luckyl')).rejects.toThrow(/duplicate key/);
    await expect(newUser('Lucky_I')).rejects.toThrow(/duplicate key/);
    // Different names are still fine.
    await newUser('Donkey');
    await newUser('Dank');
  });
});

describe('start_round and advance_round', () => {
  it('saves a dealt round, then the player action that settles it', async () => {
    const id = await newUser('player1', 50);
    const dealt = startRound({ wallet: { daily: 100, bank: 50 }, shoe: stackedShoe(cards('10S 9H 9D 8C')), bet: 10 });
    const saved = await saveStart(id, dealt, { bank: 50, daily: 100 });
    expect(saved.version).toBe(0);

    let player = await getPlayer(id);
    expect(player.daily).toBe(90);
    expect(player.round!.id).toBe(saved.id);
    expect(player.round!.state).not.toHaveProperty('shoe');
    expect(player.shoe!.position).toBe(4);

    const stood = applyAction(dealt, 'stand'); // 19 beats 17, pays 20 to the bank
    const advanced = await saveAdvance(id, saved.id, 0, stood);
    expect(advanced.version).toBe(1);

    player = await getPlayer(id);
    expect(player.round).toBeNull();
    expect(player.daily).toBe(90);
    expect(player.profile).toMatchObject({ bank: 70, peak_bank: 70, rounds_played: 1, best_round_profit: 10 });

    const { rows } = await db.query<{ status: string; wagered_daily: number; returned: number }>(
      'select status, wagered_daily, returned from public.rounds where id = $1',
      [saved.id],
    );
    expect(rows[0]).toEqual({ status: 'settled', wagered_daily: 10, returned: 20 });
  });

  it('settles a blackjack on the deal in a single save', async () => {
    const id = await newUser();
    const dealt = startRound({ wallet: { daily: 100, bank: 0 }, shoe: stackedShoe(cards('AS 9H KD 7C')), bet: 10 });
    await saveStart(id, dealt, { bank: 0, daily: 100 });
    const player = await getPlayer(id);
    expect(player.round).toBeNull();
    expect(player.profile).toMatchObject({ bank: 25, peak_bank: 25, rounds_played: 1, best_round_profit: 15 });
  });

  it('keeps the peak when the bank later drops', async () => {
    const id = await newUser('player1', 100);
    const dealt = startRound({ wallet: { daily: 100, bank: 100 }, shoe: stackedShoe(cards('10S 10H 7D 8C')), bet: 150 });
    const saved = await saveStart(id, dealt, { bank: 100, daily: 100 });
    await saveAdvance(id, saved.id, 0, applyAction(dealt, 'stand')); // 17 loses to 18
    const player = await getPlayer(id);
    expect(player.profile.bank).toBe(50);
    expect(player.profile.peak_bank).toBe(100);
  });

  it('allows only one active round per player', async () => {
    const id = await newUser();
    const first = startRound({ wallet: { daily: 100, bank: 0 }, shoe: stackedShoe(cards('10S 9H 7D 8C')), bet: 10 });
    await saveStart(id, first, { bank: 0, daily: 100 });
    const second = startRound({ wallet: { daily: 90, bank: 0 }, shoe: stackedShoe(cards('10S 9H 7D 8C')), bet: 10 });
    await expect(saveStart(id, second, { bank: 0, daily: 90 })).rejects.toThrow(/duplicate key/);
    // The failed save changed nothing.
    expect((await getPlayer(id)).daily).toBe(90);
  });

  it('rejects a save when the wallet changed since it was read', async () => {
    const id = await newUser('player1', 40);
    const dealt = startRound({ wallet: { daily: 100, bank: 40 }, shoe: stackedShoe(cards('10S 9H 7D 8C')), bet: 10 });
    await expect(saveStart(id, dealt, { bank: 999, daily: 100 })).rejects.toThrow(/Bank changed/);
    await expect(saveStart(id, dealt, { bank: 40, daily: 55 })).rejects.toThrow(/Daily credits changed/);
    const player = await getPlayer(id);
    expect(player.profile.bank).toBe(40);
    expect(player.daily).toBe(100);
  });

  it('rejects a stale version, so a double-click cannot apply twice', async () => {
    const id = await newUser();
    const dealt = startRound({ wallet: { daily: 100, bank: 0 }, shoe: stackedShoe(cards('2S 9H 3D 8C 4S 5H')), bet: 10 });
    const saved = await saveStart(id, dealt, { bank: 0, daily: 100 });
    const hit = applyAction(dealt, 'hit');
    await saveAdvance(id, saved.id, 0, hit);
    await expect(saveAdvance(id, saved.id, 0, hit)).rejects.toThrow(/Round changed/);
  });

  it('rejects actions on another player\u2019s round', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    const dealt = startRound({ wallet: { daily: 100, bank: 0 }, shoe: stackedShoe(cards('10S 9H 7D 8C')), bet: 10 });
    const saved = await saveStart(alice, dealt, { bank: 0, daily: 100 });
    await expect(saveAdvance(bob, saved.id, 0, applyAction(dealt, 'stand'))).rejects.toThrow(/No active round/);
  });
});

describe('leaderboards', () => {
  it('rank by peak and by current bank, hiding players without a username', async () => {
    const a = await newUser('alice');
    const b = await newUser('bob');
    await newUser(null, 0);
    await db.query(`update public.profiles set bank = 50, peak_bank = 500, peak_reached_at = now() where id = $1`, [a]);
    await db.query(`update public.profiles set bank = 300, peak_bank = 300, peak_reached_at = now() where id = $1`, [b]);

    const allTime = await db.query('select rank, username, peak_bank from public.leaderboard_all_time order by rank');
    expect(allTime.rows).toEqual([
      { rank: 1, username: 'alice', peak_bank: 500 },
      { rank: 2, username: 'bob', peak_bank: 300 },
    ]);
    const current = await db.query('select rank, username, bank from public.leaderboard_current order by rank');
    expect(current.rows).toEqual([
      { rank: 1, username: 'bob', bank: 300 },
      { rank: 2, username: 'alice', bank: 50 },
    ]);
  });

  it('leave out hidden profiles and rank the rest without gaps', async () => {
    const a = await newUser('alice');
    const bad = await newUser('badname');
    await db.query(`update public.profiles set bank = 50, peak_bank = 50, peak_reached_at = now() where id = $1`, [a]);
    await db.query(`update public.profiles set bank = 900, peak_bank = 900, peak_reached_at = now(), hidden = true where id = $1`, [bad]);

    for (const view of ['leaderboard_all_time', 'leaderboard_current']) {
      const rows = await db.query(`select rank, username from public.${view}`);
      expect(rows.rows).toEqual([{ rank: 1, username: 'alice' }]);
    }
  });
});

describe('game day', () => {
  it('is the date in New York, not UTC', async () => {
    const { rows } = await db.query<{ ok: boolean }>(
      `select public.utc_today() = (now() at time zone 'America/New_York')::date as ok`,
    );
    expect(rows[0]?.ok).toBe(true);
  });
});

describe('access from the browser roles', () => {
  async function asRole<T>(role: 'anon' | 'authenticated', sql: string): Promise<T[]> {
    await db.exec(`set role ${role}`);
    try {
      return (await db.query<T>(sql)).rows;
    } finally {
      await db.exec('reset role');
    }
  }

  it('can read the leaderboards', async () => {
    await newUser('alice', 10);
    await db.query(`update public.profiles set peak_bank = 10, peak_reached_at = now()`);
    expect(await asRole('anon', 'select username from public.leaderboard_current')).toEqual([{ username: 'alice' }]);
    expect(await asRole('authenticated', 'select username from public.leaderboard_all_time')).toEqual([{ username: 'alice' }]);
  });

  it('cannot see profiles without a username', async () => {
    await newUser(null);
    expect(await asRole('anon', 'select username from public.profiles')).toEqual([]);
  });

  it('cannot see hidden profiles', async () => {
    const id = await newUser('badname');
    await db.query('update public.profiles set hidden = true where id = $1', [id]);
    expect(await asRole('anon', 'select username from public.profiles')).toEqual([]);
  });

  it.each(['id', 'created_at', 'username_key', '*'])('cannot read profiles.%s', async (column) => {
    await newUser('alice');
    for (const role of ['anon', 'authenticated'] as const) {
      await expect(asRole(role, `select ${column} from public.profiles`)).rejects.toThrow(/permission denied/);
    }
  });

  it.each([
    'select * from public.shoes',
    'select * from public.rounds',
    'select * from public.daily_wallets',
    "update public.profiles set bank = 1000000",
    "select public.get_player(gen_random_uuid())",
    "select public.start_round(gen_random_uuid(), 0, 100, null, '{}'::jsonb)",
    "select public.void_round(gen_random_uuid())",
  ])('is denied: %s', async (sql) => {
    await newUser('alice');
    for (const role of ['anon', 'authenticated'] as const) {
      await expect(asRole(role, sql)).rejects.toThrow(/permission denied/);
    }
  });
});

describe('streak backfill', () => {
  it('works out current and best streaks from past rounds', async () => {
    const { readFileSync } = await import('node:fs');
    const id = await newUser('alice');
    // Days played: 10 days ago, then 6, 5, 4 days ago (best 3), then yesterday and today (current 2).
    for (const ago of [10, 6, 5, 4, 1, 0]) {
      await db.query(
        `insert into public.rounds (user_id, day, status, state, bet) values ($1, public.utc_today() - $2::integer, 'settled', '{}', 1)`,
        [id, ago],
      );
    }
    await db.query('update public.profiles set streak_days = 0, streak_last_day = null, best_streak = 0 where id = $1', [id]);
    const sql = readFileSync(new URL('../migrations/20261223000000_streaks.sql', import.meta.url), 'utf8');
    const backfill = sql.slice(sql.indexOf('with days as'), sql.indexOf(' where l.user_id = p.id;') + ' where l.user_id = p.id;'.length);
    await db.exec(backfill);
    const { rows } = await db.query<{ streak_days: number; best_streak: number; last: boolean }>(
      'select streak_days, best_streak, streak_last_day = public.utc_today() as last from public.profiles where id = $1',
      [id],
    );
    expect(rows[0]).toEqual({ streak_days: 2, best_streak: 3, last: true });
  });
});
