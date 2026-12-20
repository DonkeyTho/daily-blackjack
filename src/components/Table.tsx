import { useState } from 'react';
import type { ActionType, Outcome, PublicHand, PublicRoundView } from '@engine';
import type { GameController } from '../hooks/useGame.ts';
import { useResetCountdown } from '../hooks/useResetCountdown.ts';
import { routeHref } from '../hooks/useRoute.ts';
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
  const available = player.daily + player.bank;
  // Broke between hands: Lucky Byte dozes off until the daily credits come back.
  const outOfChips = !inPlay && available < 1;
  const reaction = outOfChips ? { mood: 'sleepy' as const, line: 'out of chips. see you tomorrow!' } : dealerReaction(round);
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
          {/* Insurance the player can't afford stays visible, greyed out, so the choice isn't silently missing. */}
          {round.phase === 'insurance' && !round.legalActions.includes('insurance') && (
            <button className="btn" disabled title="Not enough spare credits for insurance">
              Insurance
            </button>
          )}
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
        <BetPanel game={game} available={available} daily={player.daily} bet={bet} setBet={setBet} />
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
  // A ten showing: no insurance is offered, the dealer just checks the hole card.
  const peekedBlackjack = round.dealerBlackjack && round.dealer[0]?.rank !== 'A';

  return (
    <>
      <div className="table-center">
        {round.phase === 'insurance' && <p className="felt-message">{insuranceMessage(round)}</p>}
        {settled && (
          <p className={`felt-message result ${net > 0 ? 'up' : net < 0 ? 'down' : ''}`}>
            {net > 0 ? `+${net}` : net < 0 ? `${net}` : '±0'}
            {round.insurance && (
              <span className="felt-note"> insurance {round.insurance.payout > 0 ? 'paid' : 'lost'}</span>
            )}
            {round.evenMoney && <span className="felt-note"> even money paid</span>}
            {peekedBlackjack && <span className="felt-note"> dealer peeked under the {round.dealer[0]?.rank}. no insurance on a ten</span>}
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
    <div className={`hand ${active ? 'active' : ''} ${handResultClass(hand)}`}>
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

function insuranceMessage(round: PublicRoundView): string {
  if (round.evenMoneyOffer) return 'Dealer shows an ace. Take even money (1:1 now) on your blackjack?';
  if (round.legalActions.includes('insurance')) {
    return `Dealer shows an ace. Insurance costs ${round.insuranceCost} (half your bet) and pays 2:1.`;
  }
  if (round.insuranceCost < 1) return 'Dealer shows an ace. Insurance needs a bet of 2 or more.';
  const spare = round.wallet.daily + round.wallet.bank;
  return spare > 0
    ? `Dealer shows an ace. Insurance costs ${round.insuranceCost}, but you only have ${spare} spare.`
    : `Dealer shows an ace. Insurance costs ${round.insuranceCost}, but all your credits are on the table.`;
}

/** Winning hands glow and grow a little; losing ones (and busts, straight away) shrink and grey out. */
function handResultClass(hand: PublicHand): string {
  if (hand.outcome === 'win' || hand.outcome === 'blackjack') return 'hand-won';
  if (hand.outcome === 'lose' || hand.outcome === 'surrender' || hand.status === 'bust') return 'hand-lost';
  return '';
}

/** Shown instead of the chips when the player has nothing left to bet. */
function OutOfChips() {
  const clock = useResetCountdown('clock');
  return (
    <div className="bet-panel out-of-chips" role="status">
      <h2>Out of chips</h2>
      <p className="out-of-chips-clock">
        <span className="stat-label">100 fresh credits in</span>
        <span className="num">{clock}</span>
      </p>
      <p className="hint">
        New daily credits arrive at midnight ET (New York time). Your bank and peak stay on the boards.
      </p>
      <a className="btn btn-quiet" href={routeHref('leaderboards')}>
        See the leaderboards
      </a>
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
  const amount = Math.max(0, Math.min(bet, available));

  if (available < 1) return <OutOfChips />;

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
