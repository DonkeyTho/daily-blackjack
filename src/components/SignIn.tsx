import { useState } from 'react';
import { useProviders } from '../hooks/useProviders.ts';
import { routeHref } from '../hooks/useRoute.ts';
import { useServerStatus } from '../lib/server-status.ts';
import { PROVIDER_NAME, signInWith, type Provider } from '../lib/supabase.ts';
import { CatDealer } from './CatDealer.tsx';

const FEATURES = [
  { value: '100', label: 'free credits a day' },
  { value: '3:2', label: 'blackjack pays' },
  { value: '∞', label: 'no table max' },
];

/** The signed-out home page: one centered card with the dealer, the pitch and the sign-in button. */
export function SignIn() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Provider | null>(null);
  const down = useServerStatus() === 'down';
  const providers = useProviders();

  async function signIn(provider: Provider) {
    setPending(provider);
    setError(null);
    // On success the browser leaves for GitHub or Google, so we only get a message back on failure.
    const message = await signInWith(provider);
    if (message) {
      setError(message);
      setPending(null);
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

      <div className="login-buttons">
        {providers.map((provider, i) => (
          <button
            key={provider}
            className={`btn btn-large login-button ${i === 0 ? 'btn-primary' : ''}`}
            onClick={() => void signIn(provider)}
            disabled={pending !== null || down}
          >
            {pending === provider ? `Opening ${PROVIDER_NAME[provider]}…` : `Sign in with ${PROVIDER_NAME[provider]}`}
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      <a className="login-link" href={routeHref('leaderboards')}>
        or just look at the leaderboards →
      </a>

      <p className="login-rules">3-deck shoe · dealer stands on soft 17 · late surrender · unused daily credits expire</p>
      <p className="login-privacy">
        Signing in shares your name and email with this game, and nothing else.{' '}
        <a href={routeHref('privacy')}>Privacy</a>
      </p>
    </section>
  );
}
