import { useEffect, useState } from 'react';
import {
  fetchBoard,
  TOP_N,
  type AllTimeRow,
  type Board,
  type BoardData,
  type CurrentRow,
} from '../lib/leaderboards.ts';

const BOARDS: { id: Board; title: string; blurb: string }[] = [
  { id: 'all-time', title: 'All-Time Greats', blurb: 'The highest bank anyone has ever reached.' },
  { id: 'current', title: 'Current Leaders', blurb: "Who's holding the biggest bank right now." },
];

export function Leaderboards({ username }: { username: string | null }) {
  const [board, setBoard] = useState<Board>('all-time');
  const info = BOARDS.find((b) => b.id === board)!;

  return (
    <section className="panel leaderboards">
      <div className="tabs" role="tablist" aria-label="Leaderboards">
        {BOARDS.map((b) => (
          <button
            key={b.id}
            role="tab"
            aria-selected={board === b.id}
            className={`tab ${board === b.id ? 'tab-active' : ''}`}
            onClick={() => setBoard(b.id)}
          >
            {b.title}
          </button>
        ))}
      </div>
      <p className="hint">{info.blurb}</p>
      {/* Remount per board so each one loads fresh. */}
      <BoardTable key={board} board={board} username={username} />
    </section>
  );
}

type LoadState<B extends Board> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: BoardData<B>; loadedAt: Date };

function BoardTable<B extends Board>({ board, username }: { board: B; username: string | null }) {
  const [state, setState] = useState<LoadState<B>>({ status: 'loading' });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchBoard(board, username)
      .then((data) => !cancelled && setState({ status: 'ready', data, loadedAt: new Date() }))
      .catch((e: unknown) => !cancelled && setState({ status: 'error', message: e instanceof Error ? e.message : 'Could not load' }));
    return () => {
      cancelled = true;
    };
  }, [board, username, reload]);

  if (state.status === 'loading') return <p className="loading-inline">Loading…</p>;
  if (state.status === 'error') {
    return (
      <p className="error">
        Couldn't load the leaderboard: {state.message}{' '}
        <button className="btn btn-quiet" onClick={() => setReload((n) => n + 1)}>
          Retry
        </button>
      </p>
    );
  }

  const { top, me, meMissing } = state.data;
  const allTime = board === 'all-time';

  if (top.length === 0) {
    return <p className="empty">Nobody's on the board yet. Win a hand and the top spot is yours.</p>;
  }

  return (
    <>
      <div className="table-scroll">
        <table className="board">
          <thead>
            <tr>
              <th className="col-rank">#</th>
              <th>Player</th>
              {allTime ? (
                <>
                  <th className="num">Peak bank</th>
                  <th className="hide-sm">Reached</th>
                  <th className="num hide-sm">Best round</th>
                </>
              ) : (
                <>
                  <th className="num">Bank</th>
                  <th className="num hide-sm">Peak</th>
                </>
              )}
              <th className="num hide-sm">Rounds</th>
            </tr>
          </thead>
          <tbody>
            {top.map((row) => (
              <Row key={row.username} row={row} allTime={allTime} isMe={row.username === username} />
            ))}
            {me && (
              <>
                <tr className="gap" aria-hidden="true">
                  <td colSpan={6}>⋯</td>
                </tr>
                <Row row={me} allTime={allTime} isMe />
              </>
            )}
          </tbody>
        </table>
      </div>
      {meMissing && (
        <p className="hint">
          {allTime ? "You're not on this board yet. Win a hand to get on it." : "You're not on this board right now. Bank some winnings to get on it."}
        </p>
      )}
      <p className="hint board-footer">
        Top {TOP_N} · updated {state.loadedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{' '}
        <button className="btn btn-quiet" onClick={() => setReload((n) => n + 1)}>
          Refresh
        </button>
      </p>
    </>
  );
}

function Row({ row, allTime, isMe }: { row: AllTimeRow | CurrentRow; allTime: boolean; isMe: boolean }) {
  return (
    <tr className={isMe ? 'me' : undefined}>
      <td className={`col-rank ${row.rank <= 3 ? `rank-${row.rank}` : ''}`}>{String(row.rank).padStart(2, '0')}</td>
      <td className="player">
        {row.username}
        {isMe && <span className="you"> you</span>}
      </td>
      {allTime ? (
        <>
          <td className="num score">{(row as AllTimeRow).peak_bank.toLocaleString()}</td>
          <td className="hide-sm">{formatDate((row as AllTimeRow).peak_reached_at)}</td>
          <td className="num hide-sm">+{(row as AllTimeRow).best_round_profit.toLocaleString()}</td>
        </>
      ) : (
        <>
          <td className="num score">{(row as CurrentRow).bank.toLocaleString()}</td>
          <td className="num hide-sm">{row.peak_bank.toLocaleString()}</td>
        </>
      )}
      <td className="num hide-sm">{row.rounds_played.toLocaleString()}</td>
    </tr>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}
