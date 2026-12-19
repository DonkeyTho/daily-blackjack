import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import type { GameRequest, GameSnapshot } from '../../supabase/functions/game/handler.ts';
import { supabase } from './supabase.ts';

export type { GameRequest, GameSnapshot };

export class GameApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'GameApiError';
    this.code = code;
    this.status = status;
  }
}

/** Calls the `game` Edge Function as the signed-in player. */
export async function callGame(request: GameRequest): Promise<GameSnapshot> {
  const { data, error } = await supabase.functions.invoke<GameSnapshot>('game', { body: request });
  if (!error && data) return data;

  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response;
    let body: { error?: { code?: string; message?: string } } | undefined;
    try {
      body = await response.json();
    } catch {
      // Not JSON: fall through to a generic message.
    }
    throw new GameApiError(
      body?.error?.code ?? `HTTP_${response.status}`,
      body?.error?.message ?? 'The server could not handle that request',
      response.status,
    );
  }
  if (error instanceof FunctionsFetchError) {
    throw new GameApiError('NETWORK', 'Could not reach the server. Check your connection.', 0);
  }
  throw new GameApiError('UNKNOWN', 'Something went wrong', 0);
}
