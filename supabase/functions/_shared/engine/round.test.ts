import { describe, expect, it } from 'vitest';
import { parseCard } from './cards.ts';
import { RuleError } from './errors.ts';
import { applyAction, dealerShouldHit, legalActions, startRound, toPublicView, type ActionType, type RoundState } from './round.ts';
import { DEFAULT_RULES } from './rules.ts';
import { stackedShoe } from './shoe.ts';
import { deal } from './test-helpers.ts';

function play(state: RoundState, ...actions: ActionType[]): RoundState {
  return actions.reduce(applyAction, state);
}

// Deal order reminder: player, dealer up, player, dealer hole, then draws.

describe('starting a round', () => {
  it('deals two cards each and waits for the player', () => {
    const s = deal('10S 9H 7D 8C');
    expect(s.phase).toBe('player');
    expect(s.hands[0]!.cards.map((c) => c.rank)).toEqual(['10', '7']);
    expect(s.dealer.map((c) => c.rank)).toEqual(['9', '8']);
    expect(s.wallet).toEqual({ daily: 90, bank: 0 });
  });

  it('funds the bet from daily credits, then the bank', () => {
    const s = deal('10S 9H 7D 8C', { bet: 50, wallet: { daily: 20, bank: 100 } });
    expect(s.wagered).toEqual({ fromDaily: 20, fromBank: 30 });
    expect(s.wallet).toEqual({ daily: 0, bank: 70 });
  });

  it('validates the bet', () => {
    expect(() => deal('10S 9H 7D 8C', { bet: 0 })).toThrow(RuleError);
    expect(() => deal('10S 9H 7D 8C', { bet: 5.5 })).toThrow(RuleError);
    expect(() => deal('10S 9H 7D 8C', { bet: 101 })).toThrow(RuleError);
  });

  it('allows an all-in bet across daily and bank (no table max)', () => {
    const s = deal('10S 9H 7D 8C', { bet: 600, wallet: { daily: 100, bank: 500 } });
    expect(s.wallet).toEqual({ daily: 0, bank: 0 });
  });

  it('does not modify the input wallet or shoe', () => {
    const wallet = { daily: 100, bank: 0 };
    const shoe = stackedShoe(['10S', '9H', '7D', '8C'].map(parseCard));
    startRound({ wallet, shoe, bet: 10 });
    expect(wallet).toEqual({ daily: 100, bank: 0 });
    expect(shoe.position).toBe(0);
  });

  it('reshuffles a fresh shoe when there is none or the cut card was reached', () => {
    const fresh = startRound({ wallet: { daily: 100, bank: 0 }, shoe: null, bet: 10 });
    expect(fresh.reshuffled).toBe(true);
    expect(fresh.shoe.cards).toHaveLength(156);

    const used = stackedShoe(['10S', '9H', '7D', '8C', '2S'].map(parseCard), 0);
    const s = startRound({ wallet: { daily: 100, bank: 0 }, shoe: used, bet: 10 });
    expect(s.reshuffled).toBe(true);
    expect(s.shoe.position).toBe(4);
  });

  it('keeps using a shoe that has not reached the cut card', () => {
    const s = deal('10S 9H 7D 8C');
    expect(s.reshuffled).toBe(false);
  });
});

describe('hitting and standing', () => {
  it('player wins with the higher total', () => {
    const s = play(deal('10S 9H 9D 8C'), 'stand'); // 19 vs 17
    expect(s.phase).toBe('settled');
    expect(s.hands[0]!.outcome).toBe('win');
    expect(s.hands[0]!.payout).toBe(20);
    expect(s.wallet).toEqual({ daily: 90, bank: 20 });
  });

  it('player loses with the lower total', () => {
    const s = play(deal('10S 10H 7D 8C'), 'stand'); // 17 vs 18
    expect(s.hands[0]!.outcome).toBe('lose');
    expect(s.wallet).toEqual({ daily: 90, bank: 0 });
  });

  it('a push returns the stake to the bank, not to daily credits', () => {
    const s = play(deal('10S 10H 8D 8C'), 'stand'); // 18 vs 18
    expect(s.hands[0]!.outcome).toBe('push');
    expect(s.wallet).toEqual({ daily: 90, bank: 10 });
  });

  it('busting loses and the dealer does not draw', () => {
    const s = play(deal('10S 10H 6D 6C KD 5S'), 'hit');
    expect(s.hands[0]!.status).toBe('bust');
    expect(s.hands[0]!.outcome).toBe('lose');
    expect(s.dealer).toHaveLength(2);
    expect(s.shoe.position).toBe(5);
  });

  it('dealer draws to 17 and can bust', () => {
    const s = play(deal('10S 6H 8D 10C KD'), 'stand'); // dealer 16, draws K -> 26
    expect(s.dealer).toHaveLength(3);
    expect(s.hands[0]!.outcome).toBe('win');
  });

  it('hitting to 21 stands automatically', () => {
    const s = play(deal('10S 10H 5D 7C 6S'), 'hit');
    expect(s.phase).toBe('settled');
    expect(s.hands[0]!.outcome).toBe('win');
  });

  it('player can keep hitting', () => {
    let s = deal('2S 10H 3D 7C 4S 5H');
    s = applyAction(s, 'hit');
    expect(s.phase).toBe('player');
    s = applyAction(s, 'hit'); // 2+3+4+5 = 14
    expect(s.hands[0]!.cards).toHaveLength(4);
    expect(legalActions(s)).toEqual(['hit', 'stand']);
  });
});

describe('dealer rules', () => {
  it('stands on soft 17 by default', () => {
    expect(dealerShouldHit(['AS', '6H'].map(parseCard), DEFAULT_RULES)).toBe(false);
    expect(dealerShouldHit(['10S', '6H'].map(parseCard), DEFAULT_RULES)).toBe(true);
    expect(dealerShouldHit(['10S', '7H'].map(parseCard), DEFAULT_RULES)).toBe(false);
  });

  it('hits soft 17 when configured', () => {
    expect(dealerShouldHit(['AS', '6H'].map(parseCard), { ...DEFAULT_RULES, dealerHitsSoft17: true })).toBe(true);
  });

  it('stands on soft 17 in play', () => {
    const s = play(deal('10S 6H 8D AC'), 'stand'); // dealer A6 = soft 17, player 18
    expect(s.dealer).toHaveLength(2);
    expect(s.hands[0]!.outcome).toBe('win');
  });
});

describe('blackjack and the peek', () => {
  it('player blackjack pays 3:2 straight away', () => {
    const s = deal('AS 9H KD 7C');
    expect(s.phase).toBe('settled');
    expect(s.hands[0]!.outcome).toBe('blackjack');
    expect(s.hands[0]!.payout).toBe(25);
    expect(s.wallet).toEqual({ daily: 90, bank: 25 });
  });

  it('rounds 3:2 down to a whole credit on odd bets', () => {
    const s = deal('AS 9H KD 7C', { bet: 5 });
    expect(s.hands[0]!.payout).toBe(12); // 5 stake + 7 (7.5 rounded down)
  });

  it('dealer blackjack (ten up) ends the round before the player acts', () => {
    const s = deal('10S KH 9D AC');
    expect(s.phase).toBe('settled');
    expect(s.dealerBlackjack).toBe(true);
    expect(s.hands[0]!.outcome).toBe('lose');
  });

  it('blackjack against blackjack pushes', () => {
    const s = deal('AS KH QD AC');
    expect(s.hands[0]!.outcome).toBe('push');
    expect(s.wallet.bank).toBe(10);
  });

  it('a ten up card with no blackjack lets play continue', () => {
    const s = deal('10S KH 9D 7C');
    expect(s.phase).toBe('player');
    expect(s.dealerBlackjack).toBe(false);
  });
});

describe('insurance and even money', () => {
  it('is offered when the dealer shows an ace', () => {
    const s = deal('10S AH 9D 7C');
    expect(s.phase).toBe('insurance');
    expect(legalActions(s)).toEqual(['insurance', 'decline-insurance']);
  });

  it('pays 2:1 when the dealer has blackjack', () => {
    const s = play(deal('10S AH 9D KC'), 'insurance');
    expect(s.insurance).toEqual({ bet: 5, payout: 15 });
    expect(s.hands[0]!.outcome).toBe('lose');
    // 100 - 10 bet - 5 insurance = 85 daily; 15 back to bank. Net: break even.
    expect(s.wallet).toEqual({ daily: 85, bank: 15 });
  });

  it('is lost when the dealer has no blackjack, and play continues', () => {
    const s = play(deal('10S AH 9D 7C'), 'insurance');
    expect(s.insurance).toEqual({ bet: 5, payout: 0 });
    expect(s.phase).toBe('player');
  });

  it('declining with a dealer blackjack loses the hand', () => {
    const s = play(deal('10S AH 9D KC'), 'decline-insurance');
    expect(s.hands[0]!.outcome).toBe('lose');
    expect(s.wallet).toEqual({ daily: 90, bank: 0 });
  });

  it('is called even money when the player has blackjack, and pays 1:1 at once', () => {
    const s = deal('AS AH KD 7C');
    expect(toPublicView(s).evenMoneyOffer).toBe(true);
    const taken = play(s, 'insurance');
    expect(taken.phase).toBe('settled');
    expect(taken.insurance).toBeNull();
    expect(taken.hands[0]!.outcome).toBe('win');
    expect(taken.hands[0]!.payout).toBe(20);
    expect(taken.wallet).toEqual({ daily: 90, bank: 20 });
    expect(toPublicView(taken).evenMoney).toBe(true);
  });

  it('even money pays 1:1 even when the dealer has blackjack too', () => {
    const taken = play(deal('AS AH KD KC'), 'insurance');
    expect(taken.dealerBlackjack).toBe(true);
    expect(taken.hands[0]!.payout).toBe(20);
  });

  it('even money needs no spare credits, so it is offered on an all-in blackjack', () => {
    const s = deal('AS AH KD 7C', { bet: 100 });
    expect(s.wallet).toEqual({ daily: 0, bank: 0 });
    expect(legalActions(s)).toEqual(['insurance', 'decline-insurance']);
    expect(play(s, 'insurance').wallet).toEqual({ daily: 0, bank: 200 });
  });

  it('insurance needs half the bet in spare credits', () => {
    const s = deal('10S AH 9D 7C', { bet: 100 });
    expect(legalActions(s)).toEqual(['decline-insurance']);
    expect(toPublicView(s).insuranceCost).toBe(50);
  });

  it('cannot be taken on a 1-credit bet', () => {
    const s = deal('10S AH 9D 7C', { bet: 1 });
    expect(legalActions(s)).toEqual(['decline-insurance']);
  });

  it('is skipped when disabled', () => {
    const s = deal('10S AH 9D 7C', { rules: { insurance: false } });
    expect(s.phase).toBe('player');
  });
});

describe('doubling down', () => {
  it('doubles the bet, draws one card and stands', () => {
    const s = play(deal('6S 9H 5D 8C KS'), 'double'); // 21 vs 17
    expect(s.hands[0]!.bet).toBe(20);
    expect(s.hands[0]!.cards).toHaveLength(3);
    expect(s.hands[0]!.outcome).toBe('win');
    expect(s.wallet).toEqual({ daily: 80, bank: 40 });
  });

  it('can bust on the double card', () => {
    const s = play(deal('10S 9H 5D 8C KS'), 'double');
    expect(s.hands[0]!.status).toBe('bust');
    expect(s.wallet).toEqual({ daily: 80, bank: 0 });
  });

  it('draws from the bank once daily credits run out', () => {
    const s = play(deal('6S 9H 5D 8C KS', { bet: 10, wallet: { daily: 15, bank: 50 } }), 'double');
    expect(s.wagered).toEqual({ fromDaily: 15, fromBank: 5 });
  });

  it('is only allowed on the first two cards', () => {
    const s = play(deal('2S 9H 3D 8C 4S'), 'hit');
    expect(legalActions(s)).not.toContain('double');
    expect(() => applyAction(s, 'double')).toThrow(RuleError);
  });

  it('is not allowed without enough credits', () => {
    const s = deal('6S 9H 5D 8C', { bet: 60, wallet: { daily: 100, bank: 0 } });
    expect(legalActions(s)).not.toContain('double');
  });
});

describe('splitting', () => {
  it('splits a pair into two hands that play in turn', () => {
    // Player 8 8 vs dealer 6 (hole 10). Hand 1 gets 3 (11), doubles onto 10 (21). Hand 2 gets K (18), stands.
    let s = deal('8S 6H 8D 10C 3S 10H KD 5S');
    s = applyAction(s, 'split');
    expect(s.hands).toHaveLength(2);
    expect(s.activeHand).toBe(0);
    expect(s.hands[0]!.cards.map((c) => c.rank)).toEqual(['8', '3']);
    expect(s.hands[1]!.cards.map((c) => c.rank)).toEqual(['8']);
    expect(legalActions(s)).toContain('double'); // double after split

    s = applyAction(s, 'double');
    expect(s.activeHand).toBe(1);
    expect(s.hands[1]!.cards.map((c) => c.rank)).toEqual(['8', 'K']);

    s = applyAction(s, 'stand'); // dealer 16 draws 5 -> 21
    expect(s.phase).toBe('settled');
    expect(s.hands.map((h) => h.outcome)).toEqual(['push', 'lose']);
    // 10 bet + 10 split + 10 double = 30 staked. The doubled hand (20) pushes back to the bank.
    expect(s.wagered.fromDaily).toBe(30);
    expect(s.wallet).toEqual({ daily: 70, bank: 20 });
  });

  it('splits any two ten-value cards', () => {
    const s = deal('KS 6H 10D 10C');
    expect(legalActions(s)).toContain('split');
  });

  it('cannot split unequal cards', () => {
    const s = deal('KS 6H 9D 10C');
    expect(legalActions(s)).not.toContain('split');
  });

  it('a 21 after a split is not a blackjack', () => {
    let s = deal('KS 6H KD 10C AS 7H 8D');
    s = applyAction(s, 'split'); // hand 1: K A = 21, stands at once
    expect(s.activeHand).toBe(1);
    s = applyAction(s, 'stand'); // hand 2: K 7 = 17. Dealer 16 draws 8 -> 24
    expect(s.hands[0]!.outcome).toBe('win');
    expect(s.hands[0]!.payout).toBe(20); // even money, not 3:2
  });

  it('split aces get one card each and stand', () => {
    let s = deal('AS 6H AD 10C 9S 5H 10D');
    s = applyAction(s, 'split');
    // Both hands got a card and stood, so the dealer played: 16 + 10 = bust.
    expect(s.phase).toBe('settled');
    expect(s.hands.map((h) => h.cards.length)).toEqual([2, 2]);
    expect(s.hands.map((h) => h.outcome)).toEqual(['win', 'win']);
  });

  it('does not re-split aces by default', () => {
    // Hand 1 gets another ace; it still stands. Hand 2 gets 9.
    const s = applyAction(deal('AS 6H AD 10C AH 9S 10D'), 'split');
    expect(s.hands).toHaveLength(2);
    expect(s.phase).toBe('settled');
  });

  it('re-splits aces when configured', () => {
    const s = applyAction(deal('AS 6H AD 10C AH 9S 10D', { rules: { resplitAces: true } }), 'split');
    expect(s.phase).toBe('player');
    expect(legalActions(s)).toEqual(['split', 'stand']);
  });

  it('re-splits up to four hands', () => {
    let s = deal('8S 6H 8D 10C 8H 8C 2S 2D 2H 2C');
    s = applyAction(s, 'split'); // [8 8] [8]
    s = applyAction(s, 'split'); // [8 8] [8] [8]
    s = applyAction(s, 'split'); // [8 2] [8] [8] [8]
    expect(s.hands).toHaveLength(4);
    expect(legalActions(s)).not.toContain('split');
  });

  it('cannot surrender after splitting', () => {
    const s = applyAction(deal('8S 6H 8D 10C 3S'), 'split');
    expect(legalActions(s)).not.toContain('surrender');
  });

  it('cannot double after split when DAS is off', () => {
    const s = applyAction(deal('8S 6H 8D 10C 3S', { rules: { doubleAfterSplit: false } }), 'split');
    expect(legalActions(s)).not.toContain('double');
  });
});

describe('late surrender', () => {
  it('returns half the bet to the bank', () => {
    const s = play(deal('10S 10H 6D 7C'), 'surrender');
    expect(s.hands[0]!.outcome).toBe('surrender');
    expect(s.wallet).toEqual({ daily: 90, bank: 5 });
    expect(s.dealer).toHaveLength(2);
  });

  it('is only offered on the first decision', () => {
    const s = play(deal('2S 10H 3D 7C 4S'), 'hit');
    expect(legalActions(s)).not.toContain('surrender');
  });

  it('is not offered when disabled', () => {
    expect(legalActions(deal('10S 10H 6D 7C', { rules: { lateSurrender: false } }))).not.toContain('surrender');
  });
});

describe('rule enforcement', () => {
  it('rejects actions after the round is over', () => {
    const s = play(deal('10S 9H 9D 8C'), 'stand');
    expect(() => applyAction(s, 'hit')).toThrow(expect.objectContaining({ code: 'ROUND_OVER' }));
  });

  it('rejects player actions during the insurance decision', () => {
    const s = deal('10S AH 9D 7C');
    expect(() => applyAction(s, 'hit')).toThrow(expect.objectContaining({ code: 'ILLEGAL_ACTION' }));
  });

  it('never modifies the state it was given', () => {
    const s = deal('10S 9H 9D 8C');
    const before = structuredClone(s);
    applyAction(s, 'stand');
    expect(s).toEqual(before);
  });
});

describe('public view', () => {
  it('hides the hole card and the shoe during play', () => {
    const view = toPublicView(deal('10S 9H 7D 8C'));
    expect(view.dealer).toEqual([parseCard('9H'), null]);
    expect(view.dealerTotal).toBe(9);
    expect(view).not.toHaveProperty('shoe');
    expect(JSON.stringify(view)).not.toContain('"8"');
    expect(view.legalActions).toEqual(['hit', 'stand', 'double', 'surrender']);
  });

  it('reveals everything once settled', () => {
    const view = toPublicView(play(deal('10S 9H 9D 8C'), 'stand'));
    expect(view.dealer).toEqual([parseCard('9H'), parseCard('8C')]);
    expect(view.dealerTotal).toBe(17);
    expect(view.legalActions).toEqual([]);
  });
});

describe('credit conservation', () => {
  it('money in equals money out across random full rounds', () => {
    // Play many random rounds with a real shuffled shoe and random legal moves.
    // The wallet must always equal: start - wagered + returned, and never go negative.
    let wallet = { daily: 100, bank: 1000 };
    let shoe = null as RoundState['shoe'] | null;
    for (let i = 0; i < 2000; i++) {
      const start = wallet.daily + wallet.bank;
      if (start < 1) wallet = { daily: 100, bank: 1000 };
      const bet = 1 + Math.floor(Math.random() * Math.min(50, wallet.daily + wallet.bank));
      let s = startRound({ wallet, shoe, bet });
      while (s.phase !== 'settled') {
        const options = legalActions(s);
        s = applyAction(s, options[Math.floor(Math.random() * options.length)]!);
      }
      const before = wallet.daily + wallet.bank;
      const after = s.wallet.daily + s.wallet.bank;
      expect(after).toBe(before - s.wagered.fromDaily - s.wagered.fromBank + s.returned);
      expect(s.wallet.daily).toBeGreaterThanOrEqual(0);
      expect(s.wallet.bank).toBeGreaterThanOrEqual(0);
      wallet = s.wallet;
      shoe = s.shoe;
    }
  });
});
