import { useState } from 'react';
import type { ActionType, Outcome, PublicHand, PublicRoundView } from '@engine';
import type { GameController } from '../hooks/useGame.ts';
import { useResetCountdown } from '../hooks/useResetCountdown.ts';
import { PlayingCard } from './PlayingCard.tsx';

const ACTION_LABEL: Record<ActionType, string> = {
  hit: 'Hit',
  stand: 'Stand',
  double: 'Double',
  split: 'Split',
  surrender: 'Surrender',
  insurance: 'Insurance',
  'decline-insurance': 'No insurance',
};

const OUTCOME_LABEL: Record<Outcome, string> = {
  blackjack: 'Blackjack!',
  win: 'Win',
  push: 'Push',
  lose: 'Lose',
  surrender: 'Surrendered',
};

const CHIPS = [1, 5, 25, 100];

export function Table({ game }: { game: GameController }) {
  const snapshot = game.snapshot!;
  const { round, roundId, player } = snapshot;
  const inPlay = round !== null && round.phase !== 'settled';
  // Kept here so the last bet is remembered between hands.
  const [bet, setBet] = useState(10);

  function act(move: ActionType) {
    if (roundId) void game.send({ action: 'act', roundId, move });
  }

  return (
    <section className="table">
      <div className="felt">
        {round ? <RoundView round={round} /> : <EmptyTable />}
      </div>

      {game.error && (
        <p className="error" role="alert">
          {game.error}
        </p>
      )}

      {inPlay ? (
        <div className="actions">
          {round.legalActions.map((move) => (
            <button key={move} className="btn" onClick={() => act(move)} disabled={game.busy}>
              {move === 'insurance' && round.evenMoneyOffer
                ? 'Even money'
                : move === 'decline-insurance' && round.evenMoneyOffer
                  ? 'No thanks'
                  : ACTION_LABEL[move]}
            </button>
          ))}
        </div>
      ) : (
        <BetPanel game={game} available={player.daily + player.bank} daily={player.daily} bet={bet} setBet={setBet} />
      )}
    </section>
  );
}

function EmptyTable() {
  return <p className="felt-message">Place a bet to deal.</p>;
}

function RoundView({ round }: { round: PublicRoundView }) {
  const settled = round.phase === 'settled';
  const net = round.returned - round.wagered.fromDaily - round.wagered.fromBank;

  return (
    <>
      <div className="seat">
        <div className="seat-label">
          Dealer <span className="total">{settled ? round.dealerTotal : `${round.dealerTotal} showing`}</span>
        </div>
        <div className="cards">
          {round.dealer.map((card, i) => (
            <PlayingCard key={i} card={card} />
          ))}
        </div>
      </div>

      {round.phase === 'insurance' && (
        <p className="felt-message">
          {round.evenMoneyOffer
            ? 'Dealer shows an ace. Take even money on your blackjack?'
            : 'Dealer shows an ace. Insurance costs half your bet and pays 2:1.'}
        </p>
      )}

      <div className="hands">
        {round.hands.map((hand, i) => (
          <HandView key={i} hand={hand} active={!settled && i === round.activeHand && round.phase === 'player'} />
        ))}
      </div>

      {settled && (
        <p className={`felt-message result ${net > 0 ? 'up' : net < 0 ? 'down' : ''}`}>
          {round.dealerBlackjack && 'Dealer has blackjack. '}
          {net > 0 ? `+${net} to your bank` : net < 0 ? `${net} this hand` : 'Your stake went to the bank'}
          {round.insurance && ` (insurance ${round.insurance.payout > 0 ? 'paid' : 'lost'})`}
        </p>
      )}

      {round.reshuffled && !settled && <p className="felt-note">Fresh shoe shuffled.</p>}
    </>
  );
}

function HandView({ hand, active }: { hand: PublicHand; active: boolean }) {
  return (
    <div className={`seat hand ${active ? 'active' : ''}`}>
      <div className="cards">
        {hand.cards.map((card, i) => (
          <PlayingCard key={i} card={card} />
        ))}
      </div>
      <div className="seat-label">
        <span className="total">
          {hand.soft && hand.total < 21 ? `soft ${hand.total}` : hand.total}
        </span>
        <span className="bet">
          bet {hand.bet}
          {hand.doubled && ' (doubled)'}
        </span>
        {hand.outcome && (
          <span className={`outcome outcome-${hand.outcome}`}>
            {OUTCOME_LABEL[hand.outcome]}
            {hand.payout > 0 && ` · ${hand.payout} to bank`}
          </span>
        )}
      </div>
    </div>
  );
}

interface BetPanelProps {
  game: GameController;
  available: number;
  daily: number;
  bet: number;
  setBet: (bet: number) => void;
}

function BetPanel({ game, available, daily, bet, setBet }: BetPanelProps) {
  const countdown = useResetCountdown();
  const amount = Math.min(bet, available);

  if (available < 1) {
    return (
      <div className="bet-panel">
        <p>You're out of credits. New daily credits in {countdown}.</p>
      </div>
    );
  }

  const fromBank = Math.max(0, amount - daily);

  return (
    <div className="bet-panel">
      <div className="bet-row">
        <label className="bet-input">
          Bet
          <input
            className="input"
            type="number"
            min={1}
            max={available}
            value={amount}
            onChange={(e) => setBet(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
          />
        </label>
        {CHIPS.map((chip) => (
          <button key={chip} className="chip" onClick={() => setBet(Math.min(available, amount + chip))}>
            +{chip}
          </button>
        ))}
        <button className="chip chip-max" onClick={() => setBet(available)}>
          All in
        </button>
        <button className="chip chip-clear" onClick={() => setBet(1)}>
          Reset
        </button>
      </div>
      <p className="hint">
        {fromBank > 0 ? `${amount - fromBank} from daily + ${fromBank} from your bank` : `${amount} from daily credits`}
      </p>
      <button
        className="btn btn-primary btn-large"
        onClick={() => void game.send({ action: 'deal', bet: amount })}
        disabled={game.busy || amount < 1}
      >
        {game.busy ? 'Dealing…' : 'Deal'}
      </button>
    </div>
  );
}
