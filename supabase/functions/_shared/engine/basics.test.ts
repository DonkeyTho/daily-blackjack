import { describe, expect, it } from 'vitest';
import { cardCode, parseCard, rankValue, standardDeck } from './cards.ts';
import { RuleError } from './errors.ts';
import { handValue, isBust, isTwoCardTwentyOne } from './hand.ts';
import { cryptoRandomInt, shuffle } from './random.ts';
import { cardsRemaining, createShoe, drawCard, needsReshuffle, stackedShoe } from './shoe.ts';
import { fund, payToBank } from './wallet.ts';

const cards = (codes: string) => codes.split(' ').map(parseCard);

describe('cards', () => {
  it('values ranks', () => {
    expect(rankValue('A')).toBe(1);
    expect(rankValue('7')).toBe(7);
    expect(rankValue('10')).toBe(10);
    expect(rankValue('K')).toBe(10);
  });

  it('builds a 52-card deck with no duplicates', () => {
    const deck = standardDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map(cardCode)).size).toBe(52);
  });

  it('parses and prints card codes', () => {
    expect(parseCard('10h')).toEqual({ rank: '10', suit: 'H' });
    expect(cardCode(parseCard('AS'))).toBe('AS');
    expect(() => parseCard('1S')).toThrow();
    expect(() => parseCard('AX')).toThrow();
  });
});

describe('handValue', () => {
  it.each([
    ['10S 7H', 17, false],
    ['AS 6H', 17, true],
    ['AS 6H 10D', 17, false],
    ['AS AH', 12, true],
    ['AS AH AD AC', 14, true],
    ['AS AH 9D', 21, true],
    ['AS KH', 21, true],
    ['KS QH 2D', 22, false],
    ['5S 6H AD', 12, false],
  ])('%s = %i (soft: %s)', (codes, total, soft) => {
    expect(handValue(cards(codes))).toEqual({ total, soft });
  });

  it('detects two-card 21 and busts', () => {
    expect(isTwoCardTwentyOne(cards('AS JH'))).toBe(true);
    expect(isTwoCardTwentyOne(cards('7S 7H 7D'))).toBe(false);
    expect(isBust(cards('KS QH 2D'))).toBe(true);
    expect(isBust(cards('KS AH'))).toBe(false);
  });
});

describe('random', () => {
  it('stays in range', () => {
    for (let i = 0; i < 1000; i++) {
      const n = cryptoRandomInt(6);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(6);
    }
  });

  it('rejects bad ranges', () => {
    expect(() => cryptoRandomInt(0)).toThrow(RangeError);
    expect(() => cryptoRandomInt(1.5)).toThrow(RangeError);
  });

  it('shuffle keeps every item', () => {
    const items = Array.from({ length: 50 }, (_, i) => i);
    const shuffled = shuffle([...items]);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(items);
  });

  it('shuffle is roughly uniform', () => {
    // Where does item 0 end up across many shuffles of 4 items? Each slot should get ~25%.
    const counts = [0, 0, 0, 0];
    const trials = 20000;
    for (let t = 0; t < trials; t++) counts[shuffle([0, 1, 2, 3]).indexOf(0)]!++;
    for (const c of counts) expect(c / trials).toBeGreaterThan(0.22);
  });
});

describe('shoe', () => {
  it('builds a 3-deck shoe with the cut card at 75%', () => {
    const shoe = createShoe(3, 0.75);
    expect(shoe.cards).toHaveLength(156);
    expect(shoe.cutIndex).toBe(117);
    expect(shoe.position).toBe(0);
    const aces = shoe.cards.filter((c) => c.rank === 'A' && c.suit === 'S');
    expect(aces).toHaveLength(3);
  });

  it('deals in order and reports when to reshuffle', () => {
    const shoe = stackedShoe(cards('AS 2S 3S'), 2);
    expect(drawCard(shoe)).toEqual(parseCard('AS'));
    expect(needsReshuffle(shoe)).toBe(false);
    drawCard(shoe);
    expect(needsReshuffle(shoe)).toBe(true);
    expect(cardsRemaining(shoe)).toBe(1);
    drawCard(shoe);
    expect(() => drawCard(shoe)).toThrow('Shoe is empty');
  });

  it('rejects bad settings', () => {
    expect(() => createShoe(0, 0.75)).toThrow(RangeError);
    expect(() => createShoe(3, 0)).toThrow(RangeError);
  });
});

describe('wallet', () => {
  it('spends daily credits before the bank', () => {
    const wallet = { daily: 30, bank: 100 };
    expect(fund(wallet, 50)).toEqual({ fromDaily: 30, fromBank: 20 });
    expect(wallet).toEqual({ daily: 0, bank: 80 });
  });

  it('refuses to overspend or take bad amounts', () => {
    const wallet = { daily: 10, bank: 5 };
    expect(() => fund(wallet, 16)).toThrow(RuleError);
    expect(() => fund(wallet, 0)).toThrow(RuleError);
    expect(() => fund(wallet, 2.5)).toThrow(RuleError);
    expect(wallet).toEqual({ daily: 10, bank: 5 });
  });

  it('pays into the bank', () => {
    const wallet = { daily: 0, bank: 5 };
    payToBank(wallet, 20);
    expect(wallet.bank).toBe(25);
    expect(() => payToBank(wallet, -1)).toThrow(RuleError);
  });
});
