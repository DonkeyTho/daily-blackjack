import type { PublicRoundView } from '@engine';

/** How the cat dealer is feeling about the round in front of him. */
export type DealerMood = 'idle' | 'shocked' | 'annoyed' | 'smug';

export interface DealerReaction {
  mood: DealerMood;
  line: string;
}

export function dealerReaction(round: PublicRoundView | null): DealerReaction {
  if (!round) return { mood: 'idle', line: 'place your bet' };

  if (round.phase === 'insurance') {
    return { mood: 'idle', line: round.evenMoneyOffer ? 'even money?' : 'insurance?' };
  }
  if (round.phase === 'player') {
    return { mood: 'idle', line: round.hands.length > 1 ? `hand ${round.activeHand + 1}. your move` : 'your move' };
  }

  const net = round.returned - round.wagered.fromDaily - round.wagered.fromBank;
  const outcomes = round.hands.map((h) => h.outcome);

  if (round.dealerBlackjack) return { mood: 'smug', line: 'blackjack. house wins' };
  if (outcomes.includes('blackjack')) return { mood: 'shocked', line: 'blackjack?! lucky' };
  if (outcomes.every((o) => o === 'surrender')) return { mood: 'idle', line: 'wise retreat' };
  if (net > 0) return { mood: 'annoyed', line: 'fine. take it' };
  if (net < 0) {
    const allBust = round.hands.every((h) => h.status === 'bust');
    return { mood: 'smug', line: allBust ? 'bust. purrfect' : 'house wins' };
  }
  return { mood: 'idle', line: 'push. again?' };
}
