export const SUITS = ['S', 'H', 'D', 'C'] as const;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

export type Suit = (typeof SUITS)[number];
export type Rank = (typeof RANKS)[number];

export interface Card {
  readonly rank: Rank;
  readonly suit: Suit;
}

/** Blackjack value of a rank, counting an ace as 1 (hand.ts promotes it to 11 when it fits). */
export function rankValue(rank: Rank): number {
  if (rank === 'A') return 1;
  if (rank === 'J' || rank === 'Q' || rank === 'K') return 10;
  return Number(rank);
}

export function isTenValue(card: Card): boolean {
  return rankValue(card.rank) === 10;
}

/** One standard 52-card deck in a fixed order. */
export function standardDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) deck.push({ rank, suit });
  }
  return deck;
}

/** Parse a short card code such as "AS", "10H" or "kd". Mostly used by tests. */
export function parseCard(code: string): Card {
  const upper = code.trim().toUpperCase();
  const rank = upper.slice(0, -1);
  const suit = upper.slice(-1);
  if (!(RANKS as readonly string[]).includes(rank) || !(SUITS as readonly string[]).includes(suit)) {
    throw new Error(`Invalid card code: ${code}`);
  }
  return { rank: rank as Rank, suit: suit as Suit };
}

export function cardCode(card: Card): string {
  return `${card.rank}${card.suit}`;
}
