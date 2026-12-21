import type { PublicRoundView } from '@engine';

/** How Lucky Byte, the dealer, is feeling about the round in front of him. */
export type DealerMood = 'idle' | 'shocked' | 'annoyed' | 'smug' | 'sleepy';

export interface DealerReaction {
  mood: DealerMood;
  line: string;
}

export function dealerReaction(round: PublicRoundView | null): DealerReaction {
  if (!round) return { mood: 'idle', line: 'feeling lucky?' };

  if (round.phase === 'insurance') {
    return { mood: 'idle', line: round.evenMoneyOffer ? 'even money? safe paws' : 'ace up. insurance?' };
  }
  if (round.phase === 'player') {
    return { mood: 'idle', line: round.hands.length > 1 ? `hand ${round.activeHand + 1}. your move` : 'your move' };
  }

  const net = round.returned - round.wagered.fromDaily - round.wagered.fromBank;
  const outcomes = round.hands.map((h) => h.outcome);

  if (round.evenMoney) return { mood: 'annoyed', line: 'even money. smart' };
  if (round.dealerBlackjack) {
    // A ten showing means no insurance was offered: the dealer peeked and found the ace.
    const peeked = round.dealer[0]?.rank !== 'A';
    if (outcomes.includes('push') && !round.insurance) return { mood: 'shocked', line: 'double blackjack?! push' };
    if (round.insurance && round.insurance.payout > 0) return { mood: 'annoyed', line: 'insured. smart' };
    return { mood: 'smug', line: peeked ? 'peeked. blackjack. sorry!' : 'blackjack! house luck' };
  }
  if (outcomes.includes('blackjack')) return { mood: 'shocked', line: 'blackjack!! lucky you' };
  if (outcomes.every((o) => o === 'surrender')) return { mood: 'idle', line: 'wise retreat' };
  if (net > 0) return { mood: 'annoyed', line: 'hmph. take it' };
  if (net < 0) {
    const allBust = round.hands.every((h) => h.status === 'bust');
    return { mood: 'smug', line: allBust ? 'bust. unlucky!' : 'house wins this one' };
  }
  // Came out even without a tie: one split hand won what another lost.
  if (!outcomes.every((o) => o === 'push')) return { mood: 'idle', line: 'one up, one down. even' };
  return { mood: 'idle', line: 'push. go again?' };
}
