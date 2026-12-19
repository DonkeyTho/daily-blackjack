// Set by vite.config.ts at build time.
declare const __BUILD_ID__: string;

const RELOADED_FOR = 'daily-blackjack:reloaded-for';

/**
 * Decides whether to reload for the build the server reports. Reloads at most once per
 * build, so a page that still can't get the new files never loops.
 */
export function shouldReload(liveId: unknown, runningId: string, alreadyReloadedFor: string | null): boolean {
  return typeof liveId === 'string' && liveId !== '' && liveId !== runningId && liveId !== alreadyReloadedFor;
}

async function check() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}version.json`, { cache: 'no-store' });
    if (!res.ok) return;
    const { id } = (await res.json()) as { id?: unknown };
    if (shouldReload(id, __BUILD_ID__, sessionStorage.getItem(RELOADED_FOR))) {
      sessionStorage.setItem(RELOADED_FOR, id as string);
      // A reload revalidates the page with the server, so it picks up the new build.
      location.reload();
    }
  } catch {
    // Offline or blocked: keep running the build we have.
  }
}

/** Reloads into a newer deploy on open, and whenever the player comes back to the tab. */
export function watchForNewBuild() {
  if (!import.meta.env.PROD) return;
  void check();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void check();
  });
  // Pages restored by the back button skip the initial load.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) void check();
  });
}
