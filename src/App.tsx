import type { Session } from '@supabase/supabase-js';
import { Header } from './components/Header.tsx';
import { SignIn } from './components/SignIn.tsx';
import { Table } from './components/Table.tsx';
import { UsernamePicker } from './components/UsernamePicker.tsx';
import { useGame } from './hooks/useGame.ts';
import { useSession } from './hooks/useSession.ts';
import { isConfigured } from './lib/supabase.ts';

export default function App() {
  const { session, loading } = useSession();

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
        // Remount the game when a different player signs in.
        <Game key={session.user.id} session={session} />
      ) : (
        <SignIn />
      )}
    </main>
  );
}

function Game({ session }: { session: Session }) {
  const game = useGame(session.user.id);
  const player = game.snapshot?.player ?? null;

  return (
    <>
      <Header player={player} />
      {!game.snapshot ? (
        game.error ? (
          <section className="panel intro">
            <p className="error">{game.error}</p>
          </section>
        ) : (
          <p className="loading">Shuffling…</p>
        )
      ) : !player?.username ? (
        <UsernamePicker game={game} />
      ) : (
        <Table game={game} />
      )}
    </>
  );
}
