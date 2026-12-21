import { useCallback, useEffect, useState } from 'react';
import { callGame, GameApiError, type GameRequest, type GameSnapshot } from '../lib/api.ts';
import { msUntilReset } from '../lib/reset-time.ts';
import { useServerStatus } from '../lib/server-status.ts';

// Failures where the server certainly changed nothing and the screen is still right,
// so there's no need to reload the game.
const NO_RESYNC_CODES = new Set(['BAD_REQUEST', 'USERNAME_INVALID', 'USERNAME_TAKEN', 'USERNAME_REQUIRED']);

export interface GameController {
  snapshot: GameSnapshot | null;
  busy: boolean;
  error: string | null;
  send: (request: GameRequest) => Promise<boolean>;
  clearError: () => void;
  /** Loads the game again, e.g. after a failed first load. */
  reload: () => void;
}

/** Holds the player's game state and sends requests to the server, one at a time. */
export function useGame(userId: string): GameController {
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const server = useServerStatus();
  // Bumped to load the game again: after the server comes back, at midnight, or on request.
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

  // New daily credits arrive at midnight New York time: reload then, and whenever the tab comes
  // back into view (timers don't run reliably in a hidden tab or a sleeping laptop).
  const day = snapshot?.player.day;
  useEffect(() => {
    if (!day) return;
    const reload = () => setAttempt((n) => n + 1);
    const timer = setTimeout(reload, msUntilReset() + 2_000);
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 60_000) reload();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [day]);

  const send = useCallback(async (request: GameRequest): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      setSnapshot(await callGame(request));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      // The request may have gone through even though the answer was lost, or another tab may
      // have moved the game on: load the real state. If that fails too, keep what's on screen.
      if (!(e instanceof GameApiError && NO_RESYNC_CODES.has(e.code))) {
        const fresh = await callGame({ action: 'state' }).catch(() => null);
        if (fresh) setSnapshot(fresh);
      }
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);
  const reload = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  return { snapshot, busy, error, send, clearError, reload };
}
