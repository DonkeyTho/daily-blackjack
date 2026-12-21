import type { RoundState, Shoe, Wallet } from '../_shared/engine/index.ts';

/** What `public.get_player` returns. */
export interface PlayerRecord {
  profile: {
    username: string | null;
    bank: number;
    peak_bank: number;
    peak_reached_at: string | null;
    best_round_profit: number;
    rounds_played: number;
    /** Game days in a row with a bet, as of `streak_last_day`. */
    streak_days: number;
    streak_last_day: string | null;
    best_streak: number;
  };
  /** Today's game day: the date in New York, e.g. "2026-12-19". */
  day: string;
  /** Daily credits left today (100 if the player hasn't dealt yet today). */
  daily: number;
  shoe: Shoe | null;
  round: { id: string; version: number; day: string; state: Omit<RoundState, 'shoe'> } | null;
}

export interface SavedRound {
  id: string;
  version: number;
}

/** Persistence used by the game handler. Production uses Supabase; tests use PGlite. */
export interface GameStore {
  getPlayer(userId: string): Promise<PlayerRecord | null>;
  /**
   * Saves a new round. `expected` is the wallet the round was dealt from, and `expectedShoePosition`
   * the position of the saved shoe it was dealt from (null if the player had no shoe yet).
   */
  startRound(userId: string, expected: Wallet, expectedShoePosition: number | null, state: RoundState): Promise<SavedRound>;
  advanceRound(userId: string, roundId: string, expectedVersion: number, state: RoundState): Promise<SavedRound>;
  setUsername(userId: string, username: string): Promise<void>;
  /** Deletes the player's sign-in account and, through cascades, all their game data. */
  deleteAccount(userId: string): Promise<void>;
}

export type StoreErrorKind = 'conflict' | 'not-found' | 'taken';

export class StoreError extends Error {
  readonly kind: StoreErrorKind;

  constructor(kind: StoreErrorKind, message: string) {
    super(message);
    this.name = 'StoreError';
    this.kind = kind;
  }
}

/** Turns a Postgres error code raised by the game functions into a StoreError. */
export function storeErrorFromPostgres(code: string | undefined, message: string): Error {
  switch (code) {
    case '40001': // our compare-and-swap checks
    case '23505': // unique violation: a round is already in progress
      return new StoreError('conflict', message);
    case 'P0002':
      return new StoreError('not-found', message);
    default:
      return new Error(message);
  }
}
