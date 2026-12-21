import { useSyncExternalStore } from 'react';

/**
 * Whether the game server (Supabase) is answering. A free Supabase project goes to sleep after a
 * week without visitors and has to be woken from the dashboard, so the app checks on load and
 * whenever a request fails, then keeps checking until it's back.
 */
export type ServerStatus = 'checking' | 'up' | 'down';

const RETRY_MS = 30_000;
const TIMEOUT_MS = 8_000;

let status: ServerStatus = 'checking';
let retry: ReturnType<typeof setTimeout> | undefined;
// Bumped by every check and every working request, so a slow check that fails after a request
// has already shown the server is up can't overwrite that with 'down'.
let generation = 0;
const listeners = new Set<() => void>();

function set(next: ServerStatus) {
  if (next === status) return;
  status = next;
  for (const listener of listeners) listener();
}

export function getServerStatus(): ServerStatus {
  return status;
}

export function subscribeServerStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useServerStatus(): ServerStatus {
  return useSyncExternalStore(subscribeServerStatus, getServerStatus);
}

/** A request worked, so the server is up. */
export function reportServerUp() {
  clearTimeout(retry);
  generation++;
  set('up');
}

/** A request failed in a way that looks like the server, not the player: check properly. */
export function reportServerTrouble() {
  void checkServer();
}

/** Asks Supabase's health endpoint whether it's up; while it's down, asks again every 30 seconds. */
export async function checkServer(fetchImpl: typeof fetch = fetch): Promise<ServerStatus> {
  clearTimeout(retry);
  const mine = ++generation;
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return status;

  const ok = await fetchImpl(`${url}/auth/v1/health`, {
    headers: { apikey: key },
    signal: timeoutSignal(TIMEOUT_MS),
  }).then(
    (res) => res.ok,
    () => false,
  );

  if (mine !== generation) return status;
  set(ok ? 'up' : 'down');
  if (!ok) retry = setTimeout(() => void checkServer(fetchImpl), RETRY_MS);
  return status;
}

/** `AbortSignal.timeout`, which Safari only has from version 16. */
function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

/** True for failures that mean the server itself is unreachable or broken. */
export function isServerTrouble(httpStatus: number): boolean {
  return httpStatus === 0 || httpStatus >= 500;
}
