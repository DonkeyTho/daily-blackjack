import type { GameSnapshot } from '../lib/api.ts';
import { supabase } from '../lib/supabase.ts';
import { useResetCountdown } from '../hooks/useResetCountdown.ts';
import { routeHref, type Route } from '../hooks/useRoute.ts';
import { useServerStatus } from '../lib/server-status.ts';
import { MuteButton } from './MuteButton.tsx';
import { StreakFlame } from './StreakFlame.tsx';

interface HeaderProps {
  route: Route;
  signedIn: boolean;
  player: GameSnapshot['player'] | null;
}

export function Header({ route, signedIn, player }: HeaderProps) {
  const countdown = useResetCountdown();
  const clock = useResetCountdown('clock');
  const serverDown = useServerStatus() === 'down';

  return (
    <header className="header">
      <a className="brand" href={routeHref('table')}>
        Daily <b>Blackjack</b>
      </a>

      <nav className="nav" aria-label="Main">
        <a href={routeHref('table')} aria-current={route === 'table' ? 'page' : undefined}>
          Table
        </a>
        <a href={routeHref('leaderboards')} aria-current={route === 'leaderboards' ? 'page' : undefined}>
          Leaderboards
        </a>
      </nav>

      <div className="stats">
        {player && (
          <>
            <Stat label="Daily" value={player.daily} hint={`resets in ${countdown}`} />
            <Stat label="Bank" value={player.bank} hint="your score" />
            <Stat label="Peak" value={player.peakBank} hint="all-time best" />
          </>
        )}
        <div className="stat stat-reset" title="new daily credits at midnight ET (New York time)">
          <span className="stat-label">New chips in</span>
          <span className="stat-value" role="timer">
            {clock}
          </span>
        </div>
      </div>

      <div className="who">
        {player?.username && player.streak && <StreakFlame streak={player.streak} />}
        {player?.username && <span className="username">{player.username}</span>}
        <MuteButton />
        {signedIn ? (
          <button className="btn btn-quiet" onClick={() => void supabase.auth.signOut()}>
            Sign out
          </button>
        ) : (
          // Goes to the home page, which has a button for each way to sign in.
          <a
            className={`btn btn-quiet ${serverDown ? 'is-disabled' : ''}`}
            href={routeHref('table')}
            aria-disabled={serverDown || undefined}
            title={serverDown ? 'Sign-in is off while the game server is down' : undefined}
          >
            Sign in
          </a>
        )}
      </div>
    </header>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className={`stat stat-${label.toLowerCase()}`} title={hint}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value.toLocaleString()}</span>
    </div>
  );
}
