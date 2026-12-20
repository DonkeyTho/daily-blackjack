import { useState } from 'react';
import type { ActionType, Outcome, PublicHand, PublicRoundView } from '@engine';
import type { GameController } from '../hooks/useGame.ts';
import { useResetCountdown } from '../hooks/useResetCountdown.ts';
import { useTableSounds } from '../hooks/useTableSounds.ts';
import { BET_CHIPS } from '../lib/chips.ts';
import { dealerReaction } from '../lib/dealer.ts';
import { play, unlockAudio } from '../lib/sound.ts';
import { CatDealer } from './CatDealer.tsx';
import { ChipButton, ChipStacks } from './Chips.tsx';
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
  blackjack: 'Blackjack',
  win: 'Win',
  push: 'Push',
  lose: 'Lose',
  surrender: 'Surrendered',
};

export function Table({ game }: { game: GameController }) {
  const snapshot = game.snapshot!;
  const { round, roundId, player } = snapshot;
  const inPlay = round !== null && round.phase !== 'settled';
  // Kept here so the last bet is remembered between hands. 0 means no chips on the table.
  const [bet, setBet] = useState(10);
  const reaction = dealerReaction(round);
  useTableSounds(roundId, round);

  function act(move: ActionType) {
    unlockAudio();
    if (roundId) void game.send({ action: 'act', roundId, move });
  }

  return (
    <section className="table">
      <div className="felt">
        {/* The house: the cat stands behind the table, his cards in a row in front of him. */}
        <div className="dealer-zone">
          <div className="dealer-cat">
            <CatDealer mood={reaction.mood} />
            <span className="speech" aria-live="polite">
              {reaction.line}
            </span>
          </div>
          {/* Remount per round so the new cards animate in. */}
          {round ? <DealerHand key={roundId} round={round} /> : <div className="cards cards-empty" />}
        </div>

        <div className="table-rail">
          <span>blackjack pays 3:2</span>
          <span>dealer stands on soft 17</span>
          <span>insurance pays 2:1</span>
        </div>

        {round ? <RoundView key={roundId} round={round} /> : <p className="felt-message cursor">awaiting bet</p>}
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

function DealerHand({ round }: { round: PublicRoundView }) {
  const settled = round.phase === 'settled';
  return (
    <div className="dealer-hand">
      <div className="cards">
        {round.dealer.map((card, i) => (
          <PlayingCard key={i} card={card} />
        ))}
      </div>
      <div className="seat-label">
        Dealer <span className="total">{round.dealerTotal}</span>
        {!settled && <span>showing</span>}
      </div>
    </div>
  );
}

function RoundView({ round }: { round: PublicRoundView }) {
  const settled = round.phase === 'settled';
  const net = round.returned - round.wagered.fromDaily - round.wagered.fromBank;

  return (
    <>
      <div className="table-center">
        {round.phase === 'insurance' && (
          <p className="felt-message">
            {round.evenMoneyOffer
              ? 'Dealer shows an ace. Take even money on your blackjack?'
              : 'Dealer shows an ace. Insurance costs half your bet and pays 2:1.'}
          </p>
        )}
        {settled && (
          <p className={`felt-message result ${net > 0 ? 'up' : net < 0 ? 'down' : ''}`}>
            {net > 0 ? `+${net}` : net < 0 ? `${net}` : '±0'}
            {round.insurance && (
              <span className="felt-note"> insurance {round.insurance.payout > 0 ? 'paid' : 'lost'}</span>
            )}
          </p>
        )}
        {round.reshuffled && !settled && <p className="felt-note">fresh shoe shuffled</p>}
      </div>

      <div className="hands">
        {round.hands.map((hand, i) => (
          <HandView key={i} hand={hand} active={!settled && i === round.activeHand && round.phase === 'player'} />
        ))}
      </div>
    </>
  );
}

function HandView({ hand, active }: { hand: PublicHand; active: boolean }) {
  return (
    <div className={`hand ${active ? 'active' : ''}`}>
      <div className="hand-main">
        <div className="cards">
          {hand.cards.map((card, i) => (
            <PlayingCard key={i} card={card} />
          ))}
        </div>
        <div className="hand-bet">
          <ChipStacks amount={hand.bet} />
          <span className="seat-label bet">bet {hand.bet.toLocaleString()}</span>
        </div>
      </div>
      <div className="seat-label">
        <span className="total">{hand.soft && hand.total < 21 ? `soft ${hand.total}` : hand.total}</span>
        {hand.doubled && <span>doubled</span>}
        {hand.outcome && (
          <span className={`outcome outcome-${hand.outcome}`}>
            {OUTCOME_LABEL[hand.outcome]}
            {hand.payout > 0 && <span className="bet"> +{hand.payout}</span>}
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
  const amount = Math.max(0, Math.min(bet, available));

  if (available < 1) {
    return (
      <div className="bet-panel">
        <p className="felt-message">
          out of credits. new daily credits in <span className="num">{countdown}</span>
        </p>
      </div>
    );
  }

  const fromBank = Math.max(0, amount - daily);

  return (
    <div className="bet-panel">
      <div className="bet-chips">
        <div className="bet-preview">{amount > 0 ? <ChipStacks amount={amount} /> : <span className="hint">add chips to bet</span>}</div>
        <div className="bet-row">
          {BET_CHIPS.map((chip) => (
            <ChipButton
              key={chip.value}
              value={chip.value}
              color={chip.color}
              onClick={() => {
                play('chip');
                setBet(Math.min(available, amount + chip.value));
              }}
              disabled={amount >= available}
            />
          ))}
        </div>
      </div>
      <div className="bet-row">
        <label className="bet-input">
          Bet
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={0}
            max={available}
            value={amount || ''}
            placeholder="0"
            onChange={(e) => setBet(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
          />
        </label>
        <button className="btn btn-quiet" onClick={() => setBet(0)} disabled={amount === 0}>
          Clear
        </button>
        <button className="btn btn-quiet" onClick={() => setBet(available)}>
          All in
        </button>
        <button
          className="btn btn-primary btn-deal"
          onClick={() => {
            unlockAudio();
            void game.send({ action: 'deal', bet: amount });
          }}
          disabled={game.busy || amount < 1}
        >
          {game.busy ? 'Dealing…' : 'Deal'}
        </button>
      </div>
      <p className="hint num">
        {amount === 0 ? 'min bet 1' : fromBank > 0 ? `${amount - fromBank} daily + ${fromBank} bank` : `${amount} from daily credits`}
      </p>
    </div>
  );
}
