import { rankValue, type Card } from './cards.ts';

export interface HandValue {
  total: number;
  /** True when an ace is being counted as 11. */
  soft: boolean;
}

export function handValue(cards: readonly Card[]): HandValue {
  let total = 0;
  let hasAce = false;
  for (const card of cards) {
    total += rankValue(card.rank);
    if (card.rank === 'A') hasAce = true;
  }
  // At most one ace can ever count as 11 without busting.
  if (hasAce && total + 10 <= 21) return { total: total + 10, soft: true };
  return { total, soft: false };
}

/** Two cards totalling 21. A split hand never counts as blackjack; callers check that. */
export function isTwoCardTwentyOne(cards: readonly Card[]): boolean {
  return cards.length === 2 && handValue(cards).total === 21;
}

export function isBust(cards: readonly Card[]): boolean {
  return handValue(cards).total > 21;
}
