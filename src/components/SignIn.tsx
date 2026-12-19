import { useState } from 'react';
import { parseCard } from '@engine';
import { routeHref } from '../hooks/useRoute.ts';
import { signInWithGitHub } from '../lib/supabase.ts';
import { CatDealer } from './CatDealer.tsx';
import { ChipStacks } from './Chips.tsx';
import { PlayingCard } from './PlayingCard.tsx';

const SHOWCASE_HAND = [parseCard('AS'), parseCard('KH')];

const FEATURES = [
  { value: '100', label: 'free credits every day' },
  { value: '3:2', label: 'blackjack payout' },
  { value: '∞', label: 'no table max' },
];

export function SignIn() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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
    <section className="hero">
      <div className="hero-scene felt" aria-hidden="true">
        <CatDealer mood="smug" />
        <span className="speech">new here? take a seat</span>
        <div className="hero-hand">
          <div className="cards">
            {SHOWCASE_HAND.map((card, i) => (
              <PlayingCard key={i} card={card} />
            ))}
          </div>
          <ChipStacks amount={1125} />
        </div>
        <span className="hero-result">Blackjack +75</span>
      </div>

      <div className="hero-copy">
        <p className="kicker">&gt; daily_blackjack --season live</p>
        <h1 className="hero-title">
          Daily <b>Blackjack</b>
        </h1>
        <p className="lead">
          A fresh stack every midnight ET. Bank your wins, ride your streaks, and see how high you can climb.
        </p>

        <ul className="features">
          {FEATURES.map((f) => (
            <li key={f.label}>
              <strong>{f.value}</strong>
              <span>{f.label}</span>
            </li>
          ))}
        </ul>

        <div className="hero-actions">
          <button className="btn btn-primary btn-large" onClick={signIn} disabled={pending}>
            {pending ? 'Opening GitHub…' : 'Sign in with GitHub'}
          </button>
          <a className="btn" href={routeHref('leaderboards')}>
            Leaderboards
          </a>
        </div>
        {error && <p className="error">{error}</p>}

        <ul className="rules">
          <li>3-deck shoe · dealer stands on soft 17 · late surrender</li>
          <li>unused daily credits expire at midnight ET (New York time)</li>
          <li>everything you win goes to your bank. your bank is your score</li>
        </ul>
      </div>
    </section>
  );
}
