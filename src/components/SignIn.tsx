import { useState } from 'react';
import { routeHref } from '../hooks/useRoute.ts';
import { useServerStatus } from '../lib/server-status.ts';
import { signInWithGitHub } from '../lib/supabase.ts';
import { CatDealer } from './CatDealer.tsx';

const FEATURES = [
  { value: '100', label: 'free credits a day' },
  { value: '3:2', label: 'blackjack pays' },
  { value: '∞', label: 'no table max' },
];

/** The signed-out home page: one centered card with the dealer, the pitch and the sign-in button. */
export function SignIn() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const down = useServerStatus() === 'down';

  async function signIn() {
    setPending(true);
    setError(null);
    // On success the browser leaves for GitHub, so we only get a message back on failure.
    const message = await signInWithGitHub();
    if (message) {
      setError(message);
      setPending(false);
    }
  }

  return (
    <section className="login">
      <div className="login-dealer">
        <CatDealer mood={down ? 'sleepy' : 'smug'} />
        <span className="speech">{down ? 'zzz… server nap' : 'new here? take a seat'}</span>
      </div>

      <h1 className="login-title">
        Daily <b>Blackjack</b>
      </h1>
      <p className="login-lead">A fresh stack every midnight ET. Bank your wins and climb the leaderboard.</p>

      <ul className="features">
        {FEATURES.map((f) => (
          <li key={f.label}>
            <strong>{f.value}</strong>
            <span>{f.label}</span>
          </li>
        ))}
      </ul>

      <button className="btn btn-primary btn-large login-button" onClick={signIn} disabled={pending || down}>
        {pending ? 'Opening GitHub…' : 'Sign in with GitHub'}
      </button>
      {error && <p className="error">{error}</p>}
      <a className="login-link" href={routeHref('leaderboards')}>
        or just look at the leaderboards →
      </a>

      <p className="login-rules">3-deck shoe · dealer stands on soft 17 · late surrender · unused daily credits expire</p>
    </section>
  );
}
