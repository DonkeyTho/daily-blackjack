// Dev-only preview: the real Table, played locally on the engine with no sign-in or server.
// Open /daily-blackjack/design/table-preview.html on the dev server.
// Add ?cards=AS,9H,KD,7C to stack the next deal (player, dealer up, player, dealer hole, then draws).
// Add ?streak=12 for a 12-day streak (and &today=0 to show it at risk).
import { StrictMode, useCallback, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  applyAction,
  createShoe,
  parseCard,
  stackedShoe,
  startRound,
  toPublicView,
  type RoundState,
  type Shoe,
  type Wallet,
} from '@engine';
import { Header } from '../src/components/Header.tsx';
import { Table } from '../src/components/Table.tsx';
import type { GameController } from '../src/hooks/useGame.ts';
import type { GameRequest } from '../src/lib/api.ts';
import '../src/index.css';

const params = new URLSearchParams(location.search);
const stacked = params.get('cards');

// A dev-only entry point, not a component module, so fast refresh doesn't apply.
// eslint-disable-next-line react-refresh/only-export-components
function Preview() {
  const [wallet, setWallet] = useState<Wallet>({ daily: 100, bank: 2500 });
  const [shoe, setShoe] = useState<Shoe>(() => createShoe(3, 0.75));
  const [state, setState] = useState<RoundState | null>(null);
  const [roundId, setRoundId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(
    async (req: GameRequest) => {
      try {
        let next: RoundState;
        if (req.action === 'deal') {
          const useShoe = stacked ? stackedShoe(stacked.split(',').map(parseCard)) : shoe;
          next = startRound({ wallet, shoe: useShoe, bet: req.bet });
          setRoundId(crypto.randomUUID());
        } else if (req.action === 'act' && state) {
          next = applyAction(state, req.move);
        } else {
          return false;
        }
        setState(next);
        setShoe(next.shoe);
        setWallet(next.wallet);
        setError(null);
        return true;
      } catch (e) {
        setError((e as Error).message);
        return false;
      }
    },
    [shoe, state, wallet],
  );

  const game: GameController = {
    snapshot: {
      player: {
        username: 'preview',
        bank: wallet.bank,
        daily: wallet.daily,
        peakBank: wallet.bank,
        peakReachedAt: null,
        bestRoundProfit: 0,
        roundsPlayed: 0,
        day: '2026-12-20',
        streak: {
          days: Number(params.get('streak') ?? 5),
          playedToday: params.get('today') !== '0',
          best: Math.max(Number(params.get('streak') ?? 5), Number(params.get('best') ?? 0)),
        },
      },
      round: state ? toPublicView(state) : null,
      roundId,
    },
    busy: false,
    error,
    send,
    clearError: () => setError(null),
  };

  return (
    <main className="page">
      <Header route="table" signedIn player={game.snapshot.player} />
      <Table game={game} />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
);
