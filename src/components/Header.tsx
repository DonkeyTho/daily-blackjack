import type { GameSnapshot } from '../lib/api.ts';
import { supabase } from '../lib/supabase.ts';
import { useResetCountdown } from '../hooks/useResetCountdown.ts';

export function Header({ player }: { player: GameSnapshot['player'] | null }) {
  const countdown = useResetCountdown();

  return (
    <header className="header">
      <span className="brand">♠ Daily Blackjack</span>
      {player && (
        <div className="stats">
          <Stat label="Daily" value={player.daily} hint={`resets in ${countdown}`} />
          <Stat label="Bank" value={player.bank} hint="your score" />
          <Stat label="Peak" value={player.peakBank} hint="all-time best" />
        </div>
      )}
      <div className="who">
        {player?.username && <span className="username">{player.username}</span>}
        <button className="btn btn-quiet" onClick={() => void supabase.auth.signOut()}>
          Sign out
        </button>
      </div>
    </header>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="stat" title={hint}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value.toLocaleString()}</span>
    </div>
  );
}
