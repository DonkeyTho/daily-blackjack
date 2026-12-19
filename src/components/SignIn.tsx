import { useState } from 'react';
import { redirectUrl, supabase } from '../lib/supabase.ts';

export function SignIn() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function signIn() {
    setPending(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: { redirectTo: redirectUrl() },
    });
    // On success the browser leaves for GitHub, so we only get here on failure.
    if (error) {
      setError(error.message);
      setPending(false);
    }
  }

  return (
    <section className="panel intro">
      <h1>Daily Blackjack</h1>
      <p className="lead">100 free credits every day. Bank your winnings. Climb the leaderboards.</p>
      <ul className="rules">
        <li>3-deck shoe · dealer stands on soft 17 · blackjack pays 3:2</li>
        <li>Unused daily credits expire at midnight UTC</li>
        <li>Everything you win goes to your bank, and your bank is your score</li>
      </ul>
      <button className="btn btn-primary btn-large" onClick={signIn} disabled={pending}>
        {pending ? 'Opening GitHub…' : 'Sign in with GitHub'}
      </button>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
