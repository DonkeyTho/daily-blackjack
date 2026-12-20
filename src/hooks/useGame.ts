import { useCallback, useEffect, useState } from 'react';
import { callGame, GameApiError, type GameRequest, type GameSnapshot } from '../lib/api.ts';
import { useServerStatus } from '../lib/server-status.ts';

// After these, the screen is out of date: reload the real state from the server.
const RESYNC_CODES = new Set(['CONFLICT', 'NO_ACTIVE_ROUND', 'ROUND_IN_PROGRESS']);

export interface GameController {
  snapshot: GameSnapshot | null;
  busy: boolean;
  error: string | null;
  send: (request: GameRequest) => Promise<boolean>;
  clearError: () => void;
}

/** Holds the player's game state and sends requests to the server, one at a time. */
export function useGame(userId: string): GameController {
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const server = useServerStatus();
  // Bumped to load again once the server comes back, if the first load failed while it was down.
  const [attempt, setAttempt] = useState(0);
  const loadFailed = !snapshot && error !== null;
  const [wasDown, setWasDown] = useState(false);
  if (server === 'down' && !wasDown) setWasDown(true);
  if (server === 'up' && wasDown) {
    setWasDown(false);
    setError(null);
    if (loadFailed) setAttempt((n) => n + 1);
  }

  useEffect(() => {
    let cancelled = false;
    callGame({ action: 'state' })
      .then((s) => {
        if (!cancelled) {
          setSnapshot(s);
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load your game');
      });
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  const send = useCallback(async (request: GameRequest): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      setSnapshot(await callGame(request));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      if (e instanceof GameApiError && RESYNC_CODES.has(e.code)) {
        setSnapshot(await callGame({ action: 'state' }).catch(() => null));
      }
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { snapshot, busy, error, send, clearError };
}
