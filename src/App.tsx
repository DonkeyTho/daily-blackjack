import type { Session } from '@supabase/supabase-js';
import { Header } from './components/Header.tsx';
import { Leaderboards } from './components/Leaderboards.tsx';
import { SignIn } from './components/SignIn.tsx';
import { Table } from './components/Table.tsx';
import { UsernamePicker } from './components/UsernamePicker.tsx';
import { useGame } from './hooks/useGame.ts';
import { useRoute, type Route } from './hooks/useRoute.ts';
import { useSession } from './hooks/useSession.ts';
import { isConfigured } from './lib/supabase.ts';

export default function App() {
  const { session, loading } = useSession();
  const route = useRoute();

  if (!isConfigured) {
    return (
      <main className="page">
        <section className="panel intro">
          <h1>Daily Blackjack</h1>
          <p className="error">
            Supabase isn't configured. Copy <code>.env.example</code> to <code>.env.local</code> and fill it in.
          </p>
        </section>
      </main>
    );
  }

  if (loading) return <main className="page" aria-busy="true" />;

  return (
    <main className="page">
      {session ? (
        // Remount when a different player signs in, so no state carries over.
        <PlayerView key={session.user.id} session={session} route={route} />
      ) : (
        <GuestView route={route} />
      )}
    </main>
  );
}

/** Not signed in: the leaderboards are public, everything else asks you to sign in. */
function GuestView({ route }: { route: Route }) {
  return (
    <>
      <Header route={route} signedIn={false} player={null} />
      {route === 'leaderboards' ? <Leaderboards username={null} /> : <SignIn />}
    </>
  );
}

function PlayerView({ session, route }: { session: Session; route: Route }) {
  // Lives above the routes, so switching to the leaderboards keeps a round in progress on screen.
  const game = useGame(session.user.id);
  const player = game.snapshot?.player ?? null;

  let content;
  if (route === 'leaderboards') {
    content = <Leaderboards username={player?.username ?? null} />;
  } else if (!game.snapshot) {
    content = game.error ? (
      <section className="panel intro">
        <p className="error">{game.error}</p>
      </section>
    ) : (
      <p className="loading">Shuffling…</p>
    );
  } else if (!player?.username) {
    content = <UsernamePicker game={game} />;
  } else {
    content = <Table game={game} />;
  }

  return (
    <>
      <Header route={route} signedIn player={player} />
      {content}
    </>
  );
}
