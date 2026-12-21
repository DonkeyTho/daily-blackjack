import {
  applyAction,
  RuleError,
  startRound,
  toPublicView,
  type ActionType,
  type PublicRoundView,
  type RoundState,
} from '../_shared/engine/index.ts';
import { StoreError, type GameStore, type PlayerRecord } from './store.ts';
import { checkUsername } from './username.ts';

/**
 * Requests the browser can send. Every request is for the signed-in player only.
 *   state         what the player sees right now
 *   deal          start a round with a bet
 *   act           take an action on the round in progress
 *   set-username  choose the name shown on the leaderboards
 *   delete-account  delete the player's account and everything stored about them, for good
 *                   (must send confirm: "DELETE")
 */
export type GameRequest =
  | { action: 'state' }
  | { action: 'deal'; bet: number }
  | { action: 'act'; roundId: string; move: ActionType }
  | { action: 'set-username'; username: string }
  | { action: 'delete-account'; confirm: 'DELETE' };

export interface PlayerSummary {
  username: string | null;
  bank: number;
  daily: number;
  peakBank: number;
  peakReachedAt: string | null;
  bestRoundProfit: number;
  roundsPlayed: number;
  /** The current game day (the date in New York). */
  day: string;
  streak: Streak;
}

/** Days in a row (New York time) with at least one bet. */
export interface Streak {
  /** The streak as it stands: 0 once a whole day has gone by without a bet. */
  days: number;
  /** True once the player has bet today; false means today's bet would keep (or start) the streak. */
  playedToday: boolean;
  best: number;
}

/** The day before a "YYYY-MM-DD" date. */
function dayBefore(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function currentStreak(profile: PlayerRecord['profile'], today: string): Streak {
  const last = profile.streak_last_day;
  const best = profile.best_streak ?? 0;
  if (last === today) return { days: profile.streak_days, playedToday: true, best };
  if (last === dayBefore(today)) return { days: profile.streak_days, playedToday: false, best };
  return { days: 0, playedToday: false, best };
}

export interface GameSnapshot {
  player: PlayerSummary;
  /** The round in progress, or the round that was just finished by this request. */
  round: PublicRoundView | null;
  roundId: string | null;
}

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'NO_PROFILE'
  | 'USERNAME_REQUIRED'
  | 'USERNAME_INVALID'
  | 'USERNAME_TAKEN'
  | 'ROUND_IN_PROGRESS'
  | 'NO_ACTIVE_ROUND'
  | 'CONFLICT'
  | 'INTERNAL'
  | RuleError['code'];

export interface GameResponse {
  status: number;
  body: GameSnapshot | { deleted: true } | { error: { code: ErrorCode; message: string } };
}

const MOVES: readonly ActionType[] = ['hit', 'stand', 'double', 'split', 'surrender', 'insurance', 'decline-insurance'];

class HttpError extends Error {
  readonly status: number;
  readonly code: ErrorCode;

  constructor(status: number, code: ErrorCode, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Handles one request from an already-authenticated player. */
export async function handleGame(store: GameStore, userId: string, body: unknown): Promise<GameResponse> {
  try {
    const request = parseRequest(body);
    if (request.action === 'delete-account') {
      // Removes the sign-in account; the profile, wallets, shoe and rounds go with it (on delete cascade).
      await store.deleteAccount(userId);
      return { status: 200, body: { deleted: true } };
    }
    const snapshot = await dispatch(store, userId, request);
    return { status: 200, body: snapshot };
  } catch (err) {
    if (err instanceof HttpError) return failure(err.status, err.code, err.message);
    if (err instanceof RuleError) return failure(400, err.code, err.message);
    if (err instanceof StoreError) {
      if (err.kind === 'not-found') return failure(409, 'NO_ACTIVE_ROUND', 'That round is no longer in progress');
      return failure(409, 'CONFLICT', 'Your game changed in another request. Refresh and try again.');
    }
    console.error('Unexpected error in game handler', err);
    return failure(500, 'INTERNAL', 'Something went wrong');
  }
}

async function dispatch(
  store: GameStore,
  userId: string,
  request: Exclude<GameRequest, { action: 'delete-account' }>,
): Promise<GameSnapshot> {
  const player = await loadPlayer(store, userId);

  switch (request.action) {
    case 'state':
      return snapshot(player, activeRoundState(player), player.round?.id ?? null);

    case 'set-username': {
      const name = request.username.trim();
      const problem = checkUsername(name);
      if (problem === 'format') {
        throw new HttpError(400, 'USERNAME_INVALID', 'Use 3 to 20 letters, numbers or underscores');
      }
      if (problem === 'blocked') throw new HttpError(400, 'USERNAME_INVALID', 'Please pick a different name');
      try {
        await store.setUsername(userId, name);
      } catch (err) {
        if (err instanceof StoreError) throw new HttpError(409, 'USERNAME_TAKEN', 'That name, or one that looks just like it, is taken');
        throw err;
      }
      return snapshot(await loadPlayer(store, userId), activeRoundState(player), player.round?.id ?? null);
    }

    case 'deal': {
      if (!player.profile.username) throw new HttpError(400, 'USERNAME_REQUIRED', 'Choose a username first');
      if (player.round) throw new HttpError(409, 'ROUND_IN_PROGRESS', 'Finish the round in progress first');
      const wallet = { daily: player.daily, bank: player.profile.bank };
      const state = startRound({ wallet, shoe: player.shoe, bet: request.bet });
      const saved = await store.startRound(userId, wallet, player.shoe?.position ?? null, state);
      return snapshot(await loadPlayer(store, userId), state, saved.id);
    }

    case 'act': {
      const round = player.round;
      if (!round || round.id !== request.roundId) {
        throw new HttpError(409, 'NO_ACTIVE_ROUND', 'That round is no longer in progress');
      }
      const current = activeRoundState(player)!;
      // A round dealt before midnight (New York) keeps going, but yesterday's unused daily credits
      // have expired: any further stake (double, split, insurance) comes from the bank.
      if (round.day !== player.day) current.wallet = { ...current.wallet, daily: 0 };
      const next = applyAction(current, request.move);
      await store.advanceRound(userId, round.id, round.version, next);
      return snapshot(await loadPlayer(store, userId), next, round.id);
    }
  }
}

async function loadPlayer(store: GameStore, userId: string): Promise<PlayerRecord> {
  const player = await store.getPlayer(userId);
  if (!player) throw new HttpError(404, 'NO_PROFILE', 'No profile found for this account');
  return player;
}

/** The saved round plus the saved shoe make up the full engine state. */
function activeRoundState(player: PlayerRecord): RoundState | null {
  if (!player.round) return null;
  if (!player.shoe) throw new Error('Active round has no saved shoe');
  return { ...player.round.state, shoe: player.shoe } as RoundState;
}

function snapshot(player: PlayerRecord, state: RoundState | null, roundId: string | null): GameSnapshot {
  const { profile } = player;
  return {
    player: {
      username: profile.username,
      bank: profile.bank,
      daily: player.daily,
      peakBank: profile.peak_bank,
      peakReachedAt: profile.peak_reached_at,
      bestRoundProfit: profile.best_round_profit,
      roundsPlayed: profile.rounds_played,
      day: player.day,
      streak: currentStreak(profile, player.day),
    },
    round: state ? toPublicView(state) : null,
    roundId: state ? roundId : null,
  };
}

function failure(status: number, code: ErrorCode, message: string): GameResponse {
  return { status, body: { error: { code, message } } };
}

function parseRequest(body: unknown): GameRequest {
  if (typeof body !== 'object' || body === null) throw badRequest('Request body must be a JSON object');
  const b = body as Record<string, unknown>;

  switch (b.action) {
    case 'state':
      return { action: 'state' };
    case 'deal':
      if (typeof b.bet !== 'number' || !Number.isSafeInteger(b.bet)) throw badRequest('"bet" must be a whole number');
      return { action: 'deal', bet: b.bet };
    case 'act':
      if (typeof b.roundId !== 'string') throw badRequest('"roundId" is required');
      if (typeof b.move !== 'string' || !MOVES.includes(b.move as ActionType)) {
        throw badRequest(`"move" must be one of: ${MOVES.join(', ')}`);
      }
      return { action: 'act', roundId: b.roundId, move: b.move as ActionType };
    case 'set-username':
      if (typeof b.username !== 'string') throw badRequest('"username" is required');
      return { action: 'set-username', username: b.username };
    case 'delete-account':
      if (b.confirm !== 'DELETE') throw badRequest('Send confirm: "DELETE" to delete your account');
      return { action: 'delete-account', confirm: 'DELETE' };
    default:
      throw badRequest('"action" must be one of: state, deal, act, set-username, delete-account');
  }
}

function badRequest(message: string): HttpError {
  return new HttpError(400, 'BAD_REQUEST', message);
}
