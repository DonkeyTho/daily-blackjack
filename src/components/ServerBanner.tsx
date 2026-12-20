import { useState } from 'react';
import { checkServer, useServerStatus } from '../lib/server-status.ts';
import { CatDealer } from './CatDealer.tsx';

/** A warning across the top of every page while the game server isn't answering. */
export function ServerBanner() {
  const status = useServerStatus();
  const [checking, setChecking] = useState(false);
  if (status !== 'down') return null;

  return (
    <section className="server-banner" role="alert">
      <CatDealer mood="sleepy" />
      <div className="server-banner-copy">
        <h2>Game server is down</h2>
        <p>
          The database is asleep or offline, so playing and signing in aren't possible right now. Your bank is safe.
          Checking again every 30 seconds.
        </p>
      </div>
      <button
        className="btn btn-quiet"
        disabled={checking}
        onClick={async () => {
          setChecking(true);
          await checkServer();
          setChecking(false);
        }}
      >
        {checking ? 'Checking…' : 'Check now'}
      </button>
    </section>
  );
}
