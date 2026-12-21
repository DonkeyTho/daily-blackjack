// End-to-end tests of the game Edge Function's logic: request handling, the engine and the
// real SQL functions together. Only the HTTP and auth wrapper in index.ts is left out.
import type { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseCard, stackedShoe } from '../functions/_shared/engine/index.ts';
import { handleGame, type GameSnapshot } from '../functions/game/handler.ts';
import { checkUsername } from '../functions/game/username.ts';
import { createTestDb, createUser, PgliteStore } from './pglite.ts';

let db: PGlite;
let store: PgliteStore;

beforeEach(async () => {
  db = await createTestDb();
  store = new PgliteStore(db);
});

/** Puts a stacked shoe in place so the next deal is predictable. */
async function stackShoe(userId: string, codes: string) {
  const shoe = stackedShoe(codes.split(' ').map(parseCard));
  await db.query('select public.save_shoe($1, $2)', [userId, JSON.stringify(shoe)]);
}

async function ok(userId: string, body: unknown): Promise<GameSnapshot> {
  const res = await handleGame(store, userId, body);
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}: ${JSON.stringify(res.body)}`);
  return res.body as GameSnapshot;
}

async function fails(userId: string, body: unknown) {
  const res = await handleGame(store, userId, body);
  expect(res.status).not.toBe(200);
  return { status: res.status, code: (res.body as { error: { code: string } }).error.code };
}

describe('state', () => {
  it('shows a new player 100 daily credits and no round', async () => {
    const id = await createUser(db, null);
    const s = await ok(id, { action: 'state' });
    expect(s.player).toMatchObject({ username: null, bank: 0, daily: 100, peakBank: 0, roundsPlayed: 0 });
    expect(s.round).toBeNull();
  });

  it('returns 404 for an account with no profile', async () => {
    expect(await fails('00000000-0000-0000-0000-000000000000', { action: 'state' })).toEqual({
      status: 404,
      code: 'NO_PROFILE',
    });
  });
});

describe('a full round', () => {
  it('deals, hides the hole card, and pays the bank when the player wins', async () => {
    const id = await createUser(db, 'player1');
    await stackShoe(id, '10S 9H 9D 8C');

    const dealt = await ok(id, { action: 'deal', bet: 10 });
    expect(dealt.player.daily).toBe(90);
    expect(dealt.round?.phase).toBe('player');
    expect(dealt.round?.dealer).toEqual([parseCard('9H'), null]);
    expect(dealt.round).not.toHaveProperty('shoe');
    expect(dealt.roundId).toBeTruthy();

    // Reloading the page shows the same round.
    const reloaded = await ok(id, { action: 'state' });
    expect(reloaded.roundId).toBe(dealt.roundId);
    expect(reloaded.round?.dealer[1]).toBeNull();

    const done = await ok(id, { action: 'act', roundId: dealt.roundId, move: 'stand' });
    expect(done.round?.phase).toBe('settled');
    expect(done.round?.hands[0]?.outcome).toBe('win');
    expect(done.round?.dealer).toHaveLength(2);
    expect(done.player).toMatchObject({ bank: 20, daily: 90, peakBank: 20, roundsPlayed: 1, bestRoundProfit: 10 });

    // The round is finished, so it no longer shows up in state.
    expect((await ok(id, { action: 'state' })).round).toBeNull();
  });

  it('settles a blackjack on the deal', async () => {
    const id = await createUser(db);
    await stackShoe(id, 'AS 9H KD 7C');
    const s = await ok(id, { action: 'deal', bet: 10 });
    expect(s.round?.phase).toBe('settled');
    expect(s.player.bank).toBe(25);
    expect((await ok(id, { action: 'state' })).round).toBeNull();
  });

  it('plays a split with a double across several requests', async () => {
    const id = await createUser(db);
    await stackShoe(id, '8S 6H 8D 10C 3S 10H KD 5S');
    let s = await ok(id, { action: 'deal', bet: 10 });
    s = await ok(id, { action: 'act', roundId: s.roundId, move: 'split' });
    s = await ok(id, { action: 'act', roundId: s.roundId, move: 'double' });
    s = await ok(id, { action: 'act', roundId: s.roundId, move: 'stand' });
    expect(s.round?.hands.map((h) => h.outcome)).toEqual(['push', 'lose']);
    expect(s.player).toMatchObject({ daily: 70, bank: 20 });
  });

  it('bets banked credits once daily credits are used up', async () => {
    const id = await createUser(db, 'player1', 500);
    await stackShoe(id, '10S 10H 7D 8C');
    const dealt = await ok(id, { action: 'deal', bet: 300 });
    expect(dealt.player).toMatchObject({ daily: 0, bank: 300 });
    const done = await ok(id, { action: 'act', roundId: dealt.roundId, move: 'stand' }); // 17 loses to 18
    expect(done.player).toMatchObject({ daily: 0, bank: 300, peakBank: 500 });
  });
});

describe('rules the server enforces', () => {
  it('requires a username before dealing', async () => {
    const id = await createUser(db, null);
    expect(await fails(id, { action: 'deal', bet: 10 })).toEqual({ status: 400, code: 'USERNAME_REQUIRED' });
  });

  it('refuses a bet larger than daily + bank', async () => {
    const id = await createUser(db, 'player1', 5);
    expect(await fails(id, { action: 'deal', bet: 106 })).toEqual({ status: 400, code: 'INSUFFICIENT_CREDITS' });
  });

  it('refuses a second deal while a round is in progress', async () => {
    const id = await createUser(db);
    await stackShoe(id, '10S 9H 7D 8C');
    await ok(id, { action: 'deal', bet: 10 });
    expect(await fails(id, { action: 'deal', bet: 10 })).toEqual({ status: 409, code: 'ROUND_IN_PROGRESS' });
  });

  it('refuses an illegal move', async () => {
    const id = await createUser(db);
    await stackShoe(id, '10S 9H 7D 8C');
    const s = await ok(id, { action: 'deal', bet: 10 });
    expect(await fails(id, { action: 'act', roundId: s.roundId, move: 'split' })).toEqual({
      status: 400,
      code: 'ILLEGAL_ACTION',
    });
  });

  it('refuses moves on a finished or unknown round', async () => {
    const id = await createUser(db);
    await stackShoe(id, '10S 9H 9D 8C');
    const s = await ok(id, { action: 'deal', bet: 10 });
    await ok(id, { action: 'act', roundId: s.roundId, move: 'stand' });
    expect(await fails(id, { action: 'act', roundId: s.roundId, move: 'hit' })).toEqual({
      status: 409,
      code: 'NO_ACTIVE_ROUND',
    });
  });

  it("can't touch another player's round", async () => {
    const alice = await createUser(db, 'alice');
    const bob = await createUser(db, 'bob');
    await stackShoe(alice, '10S 9H 7D 8C');
    const s = await ok(alice, { action: 'deal', bet: 10 });
    expect(await fails(bob, { action: 'act', roundId: s.roundId, move: 'stand' })).toEqual({
      status: 409,
      code: 'NO_ACTIVE_ROUND',
    });
  });

  it('turns a lost race (double-click) into a 409 instead of a double payout', async () => {
    const id = await createUser(db);
    await stackShoe(id, '10S 9H 9D 8C');
    const s = await ok(id, { action: 'deal', bet: 10 });
    const results = await Promise.all([
      handleGame(store, id, { action: 'act', roundId: s.roundId, move: 'stand' }),
      handleGame(store, id, { action: 'act', roundId: s.roundId, move: 'stand' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await ok(id, { action: 'state' })).player.bank).toBe(20);
  });

  it.each([
    [null],
    ['nope'],
    [{ action: 'fly' }],
    [{ action: 'deal' }],
    [{ action: 'deal', bet: 2.5 }],
    [{ action: 'act', roundId: 'x', move: 'cheat' }],
    [{ action: 'set-username' }],
  ])('rejects a malformed request: %j', async (body) => {
    const id = await createUser(db);
    expect(await fails(id, body)).toEqual({ status: 400, code: 'BAD_REQUEST' });
  });
});

describe('usernames', () => {
  it('can be set, and show up on the leaderboard after winning', async () => {
    const id = await createUser(db, null);
    const s = await ok(id, { action: 'set-username', username: '  LuckyAce  ' });
    expect(s.player.username).toBe('LuckyAce');

    await stackShoe(id, 'AS 9H KD 7C');
    await ok(id, { action: 'deal', bet: 10 });
    const { rows } = await db.query('select username, peak_bank from public.leaderboard_all_time');
    expect(rows).toEqual([{ username: 'LuckyAce', peak_bank: 25 }]);
  });

  it('must be unique, ignoring case', async () => {
    await createUser(db, 'LuckyAce');
    const id = await createUser(db, null);
    expect(await fails(id, { action: 'set-username', username: 'luckyace' })).toEqual({
      status: 409,
      code: 'USERNAME_TAKEN',
    });
  });

  it('cannot copy another name with look-alike characters', async () => {
    await createUser(db, 'LuckyAce');
    const id = await createUser(db, null);
    for (const username of ['1uckyAce', 'Lucky_Ace', 'LUCKY4CE']) {
      expect(await fails(id, { action: 'set-username', username }), username).toEqual({ status: 409, code: 'USERNAME_TAKEN' });
    }
  });

  it('goes to only one of two players claiming it at the same time', async () => {
    const a = await createUser(db, null);
    const b = await createUser(db, null);
    const results = await Promise.all([
      handleGame(store, a, { action: 'set-username', username: 'HighRoller' }),
      handleGame(store, b, { action: 'set-username', username: 'highroller' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const { rows } = await db.query("select count(*)::int as n from public.profiles where lower(username) = 'highroller'");
    expect(rows).toEqual([{ n: 1 }]);
  });

  it('can be changed to a different case of your own name', async () => {
    const id = await createUser(db, 'luckyace');
    const s = await ok(id, { action: 'set-username', username: 'LuckyAce' });
    expect(s.player.username).toBe('LuckyAce');
  });

  it('must have a valid format', async () => {
    const id = await createUser(db, null);
    expect(await fails(id, { action: 'set-username', username: 'a b' })).toEqual({
      status: 400,
      code: 'USERNAME_INVALID',
    });
  });

  it('filters offensive and staff-like names', () => {
    expect(checkUsername('Admin_01')).toBe('blocked');
    expect(checkUsername('xxSh1tl0rdxx')).toBe('blocked');
    expect(checkUsername('4dm1n')).toBe('blocked');
    expect(checkUsername('big_shit_energy')).toBe('blocked');
    expect(checkUsername('ace_of_spades')).toBe(null);
    expect(checkUsername('player1')).toBe(null);
    expect(checkUsername('Card_Shark_2026')).toBe(null);
    expect(checkUsername('no')).toBe('format');
  });

  it('sees through spacing, repeats and look-alike digits', () => {
    for (const name of ['f_u_c_k', 'fuuuuck_you', 'FvckFuk', 'b1tch', 'n1gg3r', 'Ni99a', 'r3tard_', 'h1tler88', 'x_N_a_Z_i_x']) {
      expect(checkUsername(name), name).toBe('blocked');
    }
  });

  it('blocks short words only when they stand alone', () => {
    for (const name of ['rape', 'Big_Rape', 'BigRape', 'rape69', 'spic', 'coon_hunter', 'kys', 'ass_man']) {
      expect(checkUsername(name), name).toBe('blocked');
    }
    for (const name of ['GrapeJuice', 'Scraper', 'spicy_tuna', 'raccoon', 'cucumber', 'analyst', 'Class_Act', 'crisis_mode', 'homework']) {
      expect(checkUsername(name), name).toBe(null);
    }
  });

  it('lets innocent words with blocked fragments through', () => {
    for (const name of ['therapist', 'Peacock', 'Scunthorpe', 'torpedo_ace', 'Montenegro', 'dickens_fan']) {
      expect(checkUsername(name), name).toBe(null);
    }
  });
});

describe('fixes from the bug hunt', () => {
  it("doesn't let yesterday's daily credits pay for a split after midnight", async () => {
    const id = await createUser(db, 'player1', 100);
    await stackShoe(id, '8S 9H 8D 7C 3S 2H 10D 10C 10S 10H');
    const dealt = await ok(id, { action: 'deal', bet: 25 });
    expect(dealt.round!.wallet).toEqual({ daily: 75, bank: 100 });

    // Midnight in New York: the round and its wallet row now belong to yesterday.
    await db.query('update public.daily_wallets set day = day - 1 where user_id = $1', [id]);
    await db.query('update public.rounds set day = day - 1 where user_id = $1', [id]);

    const split = await ok(id, { action: 'act', roundId: dealt.roundId, move: 'split' });
    expect(split.round!.wagered).toEqual({ fromDaily: 25, fromBank: 25 });
    expect(split.player.bank).toBe(75);
    // Today's fresh credits are untouched.
    expect(split.player.daily).toBe(100);
  });

  it('refuses a split after midnight when the bank alone cannot cover it', async () => {
    const id = await createUser(db, 'player1', 0);
    await stackShoe(id, '8S 9H 8D 7C 3S 2H 10D 10C');
    const dealt = await ok(id, { action: 'deal', bet: 25 });
    await db.query('update public.daily_wallets set day = day - 1 where user_id = $1', [id]);
    await db.query('update public.rounds set day = day - 1 where user_id = $1', [id]);
    expect(await fails(id, { action: 'act', roundId: dealt.roundId, move: 'split' })).toEqual({
      status: 400,
      code: 'ILLEGAL_ACTION',
    });
  });

  it('rejects a deal made from a shoe that has moved on since it was read', async () => {
    const id = await createUser(db, 'player1', 50);
    await stackShoe(id, '10S 7D 10H 7C 10D 7S 10C 7H');
    const stale = (await store.getPlayer(id))!;
    await ok(id, { action: 'deal', bet: 10 }); // 17 v 17, stand: a push leaves the wallet as it was
    // (the deal above settles only after a stand)
    const round = (await store.getPlayer(id))!.round!;
    await ok(id, { action: 'act', roundId: round.id, move: 'stand' });

    const { startRound } = await import('../functions/_shared/engine/index.ts');
    const replay = startRound({ wallet: { daily: stale.daily, bank: stale.profile.bank }, shoe: stale.shoe, bet: 10 });
    await expect(
      store.startRound(id, { daily: stale.daily, bank: stale.profile.bank }, stale.shoe?.position ?? null, replay),
    ).rejects.toMatchObject({ kind: 'conflict' });
  });

  it('accepts bets beyond the 32-bit integer range', async () => {
    const id = await createUser(db, 'whale', 3_000_000_000);
    const s = await ok(id, { action: 'deal', bet: 2_200_000_000 });
    expect(s.round!.hands[0]!.bet).toBe(2_200_000_000);
  });

  it('rejects names with no letter or digit, and filter look-alikes', async () => {
    const id = await createUser(db, null);
    for (const username of ['___', 'FVCK', 'shlt_happens', 'NlGGER', 'phuck', 'm0d', 'Owner']) {
      expect(await fails(id, { action: 'set-username', username }), username).toEqual({ status: 400, code: 'USERNAME_INVALID' });
    }
    for (const name of ['Pilot', 'Devin', 'Modern', 'Philly_Cheese', 'Silvia', 'Ownership']) {
      expect(checkUsername(name), name).toBe(null);
    }
  });

  it('can void a stuck round and refund what was staked', async () => {
    const id = await createUser(db, 'player1', 100);
    await stackShoe(id, '8S 9H 8D 7C 3S 2H 10D 10C 10S 10H');
    const dealt = await ok(id, { action: 'deal', bet: 25 });
    // Someone edits the bank by hand mid-round: every move now fails its balance check.
    await db.query('update public.profiles set bank = bank + 5 where id = $1', [id]);
    expect((await fails(id, { action: 'act', roundId: dealt.roundId, move: 'stand' })).code).toBe('CONFLICT');

    await db.query('select public.void_round($1)', [id]);
    const after = await ok(id, { action: 'state' });
    expect(after.round).toBeNull();
    expect(after.player.bank).toBe(130); // 105 + the 25 staked
    await ok(id, { action: 'deal', bet: 10 });
  });
});

describe('delete-account', () => {
  it('needs an explicit confirmation', async () => {
    const id = await createUser(db, 'player1', 100);
    expect(await fails(id, { action: 'delete-account' })).toEqual({ status: 400, code: 'BAD_REQUEST' });
    expect(await fails(id, { action: 'delete-account', confirm: 'yes' })).toEqual({ status: 400, code: 'BAD_REQUEST' });
    expect((await ok(id, { action: 'state' })).player.username).toBe('player1');
  });

  it('removes the account and all of its game data, even mid-round, and frees the name', async () => {
    const id = await createUser(db, 'player1', 100);
    const other = await createUser(db, 'player2', 50);
    await ok(id, { action: 'deal', bet: 10 });

    const res = await handleGame(store, id, { action: 'delete-account', confirm: 'DELETE' });
    expect(res).toEqual({ status: 200, body: { deleted: true } });

    for (const table of ['auth.users', 'public.profiles']) {
      const { rows } = await db.query(`select 1 from ${table} where id = $1`, [id]);
      expect(rows, table).toEqual([]);
    }
    for (const table of ['public.daily_wallets', 'public.shoes', 'public.rounds']) {
      const { rows } = await db.query(`select 1 from ${table} where user_id = $1`, [id]);
      expect(rows, table).toEqual([]);
    }
    // Nobody else is touched, and the old name can be taken again.
    expect((await ok(other, { action: 'state' })).player.bank).toBe(50);
    await ok(other, { action: 'set-username', username: 'player1' });
  });
});

describe('streaks', () => {
  async function shiftDays(id: string, by: number) {
    // Moves the player's history back `by` days, as if it happened that long ago.
    await db.query('update public.rounds set day = day - $2::integer where user_id = $1', [id, by]);
    await db.query(
      'update public.profiles set streak_last_day = streak_last_day - $2::integer where id = $1',
      [id, by],
    );
  }

  async function playHand(id: string) {
    await stackShoe(id, '10S 9H 10D 8C');
    const s = await ok(id, { action: 'deal', bet: 1 });
    if (s.round!.phase !== 'settled') await ok(id, { action: 'act', roundId: s.roundId, move: 'stand' });
    return (await ok(id, { action: 'state' })).player.streak;
  }

  it('starts at 0 and counts the first bet of the day', async () => {
    const id = await createUser(db, 'player1', 100);
    expect((await ok(id, { action: 'state' })).player.streak).toEqual({ days: 0, playedToday: false, best: 0 });
    expect(await playHand(id)).toEqual({ days: 1, playedToday: true, best: 1 });
    // More hands the same day don't add to it.
    expect(await playHand(id)).toEqual({ days: 1, playedToday: true, best: 1 });
  });

  it('grows on consecutive days and is at risk, not lost, until a full day is missed', async () => {
    const id = await createUser(db, 'player1', 100);
    await playHand(id);
    await shiftDays(id, 1);
    expect((await ok(id, { action: 'state' })).player.streak).toEqual({ days: 1, playedToday: false, best: 1 });
    expect(await playHand(id)).toEqual({ days: 2, playedToday: true, best: 2 });
    await shiftDays(id, 1);
    expect(await playHand(id)).toEqual({ days: 3, playedToday: true, best: 3 });
  });

  it('resets after a missed day but keeps the best', async () => {
    const id = await createUser(db, 'player1', 100);
    await playHand(id);
    await shiftDays(id, 1);
    await playHand(id);
    await shiftDays(id, 2); // skipped a whole day
    expect((await ok(id, { action: 'state' })).player.streak).toEqual({ days: 0, playedToday: false, best: 2 });
    expect(await playHand(id)).toEqual({ days: 1, playedToday: true, best: 2 });
  });
});
