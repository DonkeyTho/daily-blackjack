import { reportServerTrouble, reportServerUp } from './server-status.ts';
import { supabase } from './supabase.ts';

export type Board = 'all-time' | 'current';

/** A row of `public.leaderboard_all_time`. */
export interface AllTimeRow {
  rank: number;
  username: string;
  peak_bank: number;
  peak_reached_at: string;
  best_round_profit: number;
  rounds_played: number;
}

/** A row of `public.leaderboard_current`. */
export interface CurrentRow {
  rank: number;
  username: string;
  bank: number;
  peak_bank: number;
  rounds_played: number;
}

export type BoardRow<B extends Board> = B extends 'all-time' ? AllTimeRow : CurrentRow;

const VIEW = { 'all-time': 'leaderboard_all_time', current: 'leaderboard_current' } as const;

export const TOP_N = 25;

export interface BoardData<B extends Board> {
  top: BoardRow<B>[];
  /** The signed-in player's row when they're on the board but outside the top N. */
  me: BoardRow<B> | null;
  /** True when the signed-in player isn't on this board at all yet. */
  meMissing: boolean;
}

/** Reads a leaderboard through the public Data API (row-level security allows these views). */
export async function fetchBoard<B extends Board>(board: B, username: string | null): Promise<BoardData<B>> {
  try {
    const data = await readBoard(board, username);
    reportServerUp();
    return data;
  } catch (err) {
    reportServerTrouble();
    throw new Error("Couldn't reach the leaderboard. Try again in a moment.", { cause: err });
  }
}

async function readBoard<B extends Board>(board: B, username: string | null): Promise<BoardData<B>> {
  const view = VIEW[board];
  const top = await supabase.from(view).select('*').order('rank').order('username').limit(TOP_N);
  if (top.error) throw new Error(top.error.message);
  const rows = top.data as BoardRow<B>[];

  if (!username || rows.some((r) => r.username === username)) {
    return { top: rows, me: null, meMissing: false };
  }

  // Filtering the view by name still gives the rank across the whole board,
  // because the rank is worked out before the filter applies.
  const mine = await supabase.from(view).select('*').eq('username', username).maybeSingle();
  if (mine.error) throw new Error(mine.error.message);
  return { top: rows, me: (mine.data as BoardRow<B> | null) ?? null, meMissing: !mine.data };
}
