import { useState } from 'react';
import { deleteAccount } from '../lib/api.ts';
import { routeHref } from '../hooks/useRoute.ts';

const UPDATED = 'December 21, 2026';
const ISSUES = 'https://github.com/DonkeyTho/daily-blackjack/issues';

/** What the game stores and why, plus the button to delete your account. */
export function Privacy({ signedIn }: { signedIn: boolean }) {
  return (
    <article className="panel privacy">
      <h1>Privacy</h1>
      <p className="hint">Last updated {UPDATED}</p>

      <p>
        Daily Blackjack is a free hobby game. There are no ads, no payments and no tracking. It keeps only what it needs to
        sign you in and run the leaderboards.
      </p>

      <h2>What is stored</h2>
      <ul>
        <li>
          <b>From GitHub or Google, when you sign in:</b> your email address, your name, your account's username and
          profile picture link, and an account id. Nothing else from your account is requested, and the game can't post
          or act as you.
        </li>
        <li>
          <b>Your game:</b> the name you pick for the leaderboards, your credits and stats, and a record of each hand
          (cards, bets and results).
        </li>
        <li>
          <b>Logs:</b> the database host keeps short-lived technical logs of requests, which include IP addresses.
        </li>
        <li>
          <b>In your browser:</b> your sign-in session and your sound setting. No tracking or advertising cookies.
        </li>
      </ul>

      <h2>Who can see it</h2>
      <ul>
        <li>
          <b>Everyone:</b> your game name and stats on the leaderboards. Your email and real name are never shown or shared.
        </li>
        <li>
          <b>The services that run the game:</b> <a href="https://supabase.com/privacy">Supabase</a> (sign-in and
          database, in the US), <a href="https://docs.github.com/site-policy/privacy-policies">GitHub Pages</a> (hosting)
          and <a href="https://policies.google.com/privacy">Google Fonts</a> (fonts). They see your IP address when your
          browser loads from them.
        </li>
      </ul>
      <p>Your data is never sold, rented or used for advertising.</p>

      <h2>Deleting your data</h2>
      <p>
        You can delete your account at any time: your sign-in record, email, name, game name, stats and hand history are
        removed straight away. Your name leaves the leaderboards and becomes free for someone else.
      </p>
      {signedIn ? (
        <DeleteAccount />
      ) : (
        <p className="hint">Sign in to delete your account from here.</p>
      )}

      <h2>Other things</h2>
      <ul>
        <li>The game isn't meant for children under 13.</li>
        <li>No real money is involved: credits can't be bought, sold or cashed out.</li>
        <li>If this page changes, the date at the top changes with it.</li>
        <li>
          Questions or requests: <a href={ISSUES}>open an issue on GitHub</a>.
        </li>
      </ul>

      <a className="login-link" href={routeHref('table')}>
        ← back to the table
      </a>
    </article>
  );
}

function DeleteAccount() {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmed = typed.trim().toUpperCase() === 'DELETE';

  async function run() {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount();
      window.location.hash = '#/';
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete your account');
      setBusy(false);
    }
  }

  return (
    <div className="danger-zone">
      <label>
        Type <b>DELETE</b> to confirm. This can't be undone.
        <input
          className="input"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          aria-label="Type DELETE to confirm"
        />
      </label>
      <button className="btn btn-danger" onClick={() => void run()} disabled={!confirmed || busy}>
        {busy ? 'Deleting…' : 'Delete my account'}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
