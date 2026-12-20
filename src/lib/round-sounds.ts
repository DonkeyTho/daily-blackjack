import type { PublicRoundView } from '@engine';
import type { SoundName } from './sound.ts';

/** The parts of the table that decide what to play when it changes. */
export interface TableSoundState {
  roundId: string | null;
  cards: number;
  settled: boolean;
  net: number;
  playerBlackjack: boolean;
}

export function tableSoundState(roundId: string | null, round: PublicRoundView | null): TableSoundState {
  if (!round) return { roundId, cards: 0, settled: false, net: 0, playerBlackjack: false };
  return {
    roundId,
    cards: round.dealer.length + round.hands.reduce((n, h) => n + h.cards.length, 0),
    settled: round.phase === 'settled',
    net: round.returned - round.wagered.fromDaily - round.wagered.fromBank,
    playerBlackjack: round.hands.some((h) => h.outcome === 'blackjack'),
  };
}

export interface ScheduledSound {
  name: SoundName;
  /** Seconds from now. */
  delay: number;
}

// How long the deal swish lasts, so the outcome sound waits for it.
const SWISH_LENGTH = 0.26;

/**
 * What to play when the table goes from `prev` to `next`: one swish when cards are dealt, then the
 * outcome once the round settles. Returns nothing for the first look at the table (page load), so
 * reopening the page doesn't replay the last hand.
 */
export function soundsForChange(prev: TableSoundState | null, next: TableSoundState): ScheduledSound[] {
  if (!prev || !next.roundId) return [];

  const newRound = prev.roundId !== next.roundId;
  if (!newRound && prev.settled) return [];

  // One swish per deal, however many cards came out: a swish per card got repetitive.
  const dealt = newRound ? next.cards : Math.max(0, next.cards - prev.cards);
  const sounds: ScheduledSound[] = dealt > 0 ? [{ name: 'deal', delay: 0 }] : [];

  if (next.settled && (newRound || !prev.settled)) {
    const at = (dealt > 0 ? SWISH_LENGTH : 0) + 0.12;
    if (next.playerBlackjack && next.net > 0) {
      sounds.push({ name: 'blackjack', delay: at }, { name: 'meow', delay: at + 0.75 });
    } else if (next.net > 0) {
      sounds.push({ name: 'win', delay: at });
    } else if (next.net < 0) {
      sounds.push({ name: 'lose', delay: at });
    } else {
      sounds.push({ name: 'push', delay: at });
    }
  }
  return sounds;
}
