import { standardDeck, type Card } from './cards.ts';
import { cryptoRandomInt, shuffle, type RandomInt } from './random.ts';

export interface Shoe {
  /** Every card in the shoe, in deal order. */
  cards: Card[];
  /** Index of the next card to deal. */
  position: number;
  /** When `position` reaches this index, the shoe is reshuffled before the next round. */
  cutIndex: number;
}

export function createShoe(decks: number, penetration: number, randomInt: RandomInt = cryptoRandomInt): Shoe {
  if (!Number.isInteger(decks) || decks < 1) throw new RangeError('decks must be a positive integer');
  if (!(penetration > 0 && penetration <= 1)) throw new RangeError('penetration must be in (0, 1]');
  const cards: Card[] = [];
  for (let d = 0; d < decks; d++) cards.push(...standardDeck());
  shuffle(cards, randomInt);
  return { cards, position: 0, cutIndex: Math.floor(cards.length * penetration) };
}

/** A shoe with a fixed card order, for tests and replays. The cut card is never reached by default. */
export function stackedShoe(cards: Card[], cutIndex = cards.length): Shoe {
  return { cards: [...cards], position: 0, cutIndex };
}

export function needsReshuffle(shoe: Shoe): boolean {
  return shoe.position >= shoe.cutIndex;
}

export function cardsRemaining(shoe: Shoe): number {
  return shoe.cards.length - shoe.position;
}

/** Deals the next card, mutating the shoe. */
export function drawCard(shoe: Shoe): Card {
  const card = shoe.cards[shoe.position];
  // The cut card sits well before the end, so one round can't run a 3-deck shoe dry.
  if (!card) throw new Error('Shoe is empty');
  shoe.position++;
  return card;
}
