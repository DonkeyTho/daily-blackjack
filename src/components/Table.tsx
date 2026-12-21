import { useEffect, useRef, useState } from 'react';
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

/** Whole credits with thousands separators, like the header: 2,585. */
const fmt = (n: number) => n.toLocaleString();

/** +20, −5 or ±0. */
function signed(n: number): string {
  return n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(-n)}` : '±0';
}

// After a round ends the chips appear where the action buttons were: ignore clicks this soon after,
// so the second click of a double-click on Stand doesn't quietly add a chip to the next bet.
const ARM_DELAY_MS = 450;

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

  // On a phone the buttons can end up below the screen as the table grows: bring them into view
  // whenever what the player can do changes.
  const controlsRef = useRef<HTMLDivElement>(null);
  const controlsKey = `${roundId}:${round?.phase}:${round?.activeHand}:${round?.hands.length}`;
  useEffect(() => {
    if (window.matchMedia('(max-width: 640px)').matches) {
      controlsRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [controlsKey]);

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

      <div ref={controlsRef}>
      {inPlay ? (
        <div className="actions">
          {/* Insurance the player can't afford stays visible, greyed out, so the choice isn't silently missing. */}
          {round.phase === 'insurance' && !round.legalActions.includes('insurance') && (
            <button className="btn" disabled title={insuranceMessage(round).replace('Dealer shows an ace. ', '')}>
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
        <BetPanel
          game={game}
          available={available}
          daily={player.daily}
          bet={bet}
          setBet={setBet}
          afterRound={round !== null}
        />
      )}
      </div>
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
            {signed(net)}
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
          <HandView
            key={i}
            hand={hand}
            active={!settled && i === round.activeHand && round.phase === 'player'}
            split={round.hands.length > 1}
          />
        ))}
      </div>
    </>
  );
}

function HandView({ hand, active, split }: { hand: PublicHand; active: boolean; split: boolean }) {
  // An ace and a ten after a split is 21, not a blackjack: say so, so the 1:1 payout isn't a surprise.
  const splitTwentyOne = split && hand.cards.length === 2 && hand.total === 21;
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
        {splitTwentyOne && (
          <span className="split-note" title="A 21 after a split isn't a blackjack, so it pays 1:1 instead of 3:2">
            split 21 · pays 1:1
          </span>
        )}
        {hand.outcome && (
          <span className={`outcome outcome-${hand.outcome}`}>
            {OUTCOME_LABEL[hand.outcome]}
            {/* What the hand made or lost, matching the result above: a surrender on 10 reads −5. */}
            {hand.outcome !== 'push' && <span className="bet"> {signed(hand.payout - hand.bet)}</span>}
          </span>
        )}
      </div>
    </div>
  );
}

function insuranceMessage(round: PublicRoundView): string {
  if (round.evenMoneyOffer) return 'Dealer shows an ace. Take even money (1:1 now) on your blackjack?';
  if (round.legalActions.includes('insurance')) {
    return `Dealer shows an ace. Insurance costs ${fmt(round.insuranceCost)} (half your bet) and pays 2:1.`;
  }
  if (round.insuranceCost < 1) return 'Dealer shows an ace. Insurance needs a bet of 2 or more.';
  const spare = round.wallet.daily + round.wallet.bank;
  return spare > 0
    ? `Dealer shows an ace. Insurance costs ${fmt(round.insuranceCost)}, but you only have ${fmt(spare)} spare.`
    : `Dealer shows an ace. Insurance costs ${fmt(round.insuranceCost)}, but all your credits are on the table.`;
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
    <div className="bet-panel out-of-chips">
      {/* Only the heading is announced: the ticking clock would be read out every second. */}
      <h2 role="status">Out of chips</h2>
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
  /** True when this replaces the action buttons of a round that just ended. */
  afterRound: boolean;
}

function BetPanel({ game, available, daily, bet, setBet, afterRound }: BetPanelProps) {
  const amount = Math.max(0, Math.min(bet, available));
  const [armed, setArmed] = useState(!afterRound);
  const dealRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (armed) return;
    const timer = setTimeout(() => setArmed(true), ARM_DELAY_MS);
    return () => clearTimeout(timer);
  }, [armed]);

  // The button a keyboard player pressed is gone: put focus on Deal instead of the page top.
  useEffect(() => {
    if (afterRound && (document.activeElement === document.body || document.activeElement === null)) {
      dealRef.current?.focus({ preventScroll: true });
    }
  }, [afterRound]);

  if (available < 1) return <OutOfChips />;

  const fromBank = Math.max(0, amount - daily);
  const canDeal = !game.busy && amount >= 1;

  function deal() {
    if (!armed || !canDeal) return;
    unlockAudio();
    void game.send({ action: 'deal', bet: amount });
  }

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
                if (!armed) return;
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
            onKeyDown={(e) => {
              if (e.key === 'Enter') deal();
            }}
          />
        </label>
        <button className="btn btn-quiet" onClick={() => setBet(0)} disabled={amount === 0}>
          Clear
        </button>
        <button className="btn btn-quiet" onClick={() => setBet(available)}>
          All in
        </button>
        <button ref={dealRef} className="btn btn-primary btn-deal" onClick={deal} disabled={!canDeal}>
          {game.busy ? 'Dealing…' : 'Deal'}
        </button>
      </div>
      <p className="hint num">
        {amount === 0
          ? 'min bet 1'
          : fromBank > 0
            ? `${fmt(amount - fromBank)} daily + ${fmt(fromBank)} bank`
            : `${fmt(amount)} from daily credits`}
      </p>
    </div>
  );
}
