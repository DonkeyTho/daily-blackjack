import { describe, expect, it } from 'vitest';
import { applyAction, parseCard, stackedShoe, startRound, toPublicView, type RoundState } from '@engine';
import { chipLabel, DENOMINATIONS, MAX_DRAWN_PER_STACK, toChipStacks } from './chips.ts';
import { dealerReaction } from './dealer.ts';
import { shouldReload } from './freshness.ts';
import { msUntilReset } from './reset-time.ts';
import { soundsForChange, tableSoundState } from './round-sounds.ts';

function deal(codes: string, bet = 10): RoundState {
  return startRound({ wallet: { daily: 100, bank: 0 }, shoe: stackedShoe(codes.split(' ').map(parseCard)), bet });
}

describe('toChipStacks', () => {
  it('uses the fewest chips, highest first', () => {
    expect(toChipStacks(137).map((s) => [s.value, s.count])).toEqual([
      [100, 1],
      [25, 1],
      [5, 2],
      [1, 2],
    ]);
    expect(toChipStacks(1250).map((s) => [s.value, s.count])).toEqual([
      [1000, 1],
      [100, 2],
      [25, 2],
    ]);
  });

  it('never draws more than a capped stack per denomination, however big the bet', () => {
    for (const amount of [10_000_000, Number.MAX_SAFE_INTEGER, 99_999]) {
      const stacks = toChipStacks(amount);
      expect(stacks.length).toBeLessThanOrEqual(DENOMINATIONS.length);
      for (const s of stacks) expect(s.drawn).toBe(Math.min(s.count, MAX_DRAWN_PER_STACK));
    }
    expect(toChipStacks(10_000_000)).toEqual([expect.objectContaining({ value: 10000, count: 1000, drawn: 8 })]);
    expect(toChipStacks(Infinity)).toEqual([]);
    expect(toChipStacks(NaN)).toEqual([]);
  });

  it('labels big chips in thousands', () => {
    expect([1, 500, 1000, 10000].map(chipLabel)).toEqual(['1', '500', '1K', '10K']);
  });

  it('adds up to the amount', () => {
    for (const amount of [1, 4, 30, 99, 501, 12345]) {
      expect(toChipStacks(amount).reduce((sum, s) => sum + s.value * s.count, 0)).toBe(amount);
    }
  });

  it('draws nothing for zero or less', () => {
    expect(toChipStacks(0)).toEqual([]);
    expect(toChipStacks(-5)).toEqual([]);
  });
});

describe('msUntilReset (midnight in New York)', () => {
  const H = 3_600_000;
  it('counts to midnight EST in winter (05:00 UTC)', () => {
    expect(msUntilReset(Date.parse('2026-12-19T12:00:00Z'))).toBe(17 * H);
    expect(msUntilReset(Date.parse('2026-12-20T04:30:00Z'))).toBe(H / 2);
    expect(msUntilReset(Date.parse('2026-12-20T05:00:00Z'))).toBe(24 * H);
  });

  it('counts to midnight EDT in summer (04:00 UTC)', () => {
    expect(msUntilReset(Date.parse('2026-07-04T12:00:00Z'))).toBe(16 * H);
  });

  it('handles the days the clocks change', () => {
    // 2026-03-08 is 23 hours long in New York, 2026-11-01 is 25.
    expect(msUntilReset(Date.parse('2026-03-08T05:00:00Z'))).toBe(23 * H);
    expect(msUntilReset(Date.parse('2026-11-01T04:00:00Z'))).toBe(25 * H);
  });
});

describe('soundsForChange', () => {
  const names = (s: { name: string }[]) => s.map((x) => x.name);
  const state = (id: string | null, s: RoundState | null) => tableSoundState(id, s ? toPublicView(s) : null);

  it('stays quiet on page load, even with a finished hand on the table', () => {
    expect(soundsForChange(null, state('r1', applyAction(deal('10S 9H 9D 8C'), 'stand')))).toEqual([]);
  });

  it('plays one swish for the opening deal, not one per card', () => {
    expect(names(soundsForChange(state(null, null), state('r1', deal('10S 9H 7D 8C'))))).toEqual(['deal']);
  });

  it('deals one card on a hit, then the loss on a bust', () => {
    const start = deal('10S 10H 6D 6C KD');
    expect(names(soundsForChange(state('r1', start), state('r1', applyAction(start, 'hit'))))).toEqual(['deal', 'lose']);
  });

  it('cheers and meows on a player blackjack', () => {
    expect(names(soundsForChange(state(null, null), state('r1', deal('AS 9H KD 7C'))))).toEqual([
      'deal', 'blackjack', 'meow',
    ]);
  });

  it('plays a win after the dealer draws, and a push on a tie', () => {
    const win = deal('10S 9H 9D 6C 8H');
    expect(names(soundsForChange(state('r1', win), state('r1', applyAction(win, 'stand'))))).toEqual(['deal', 'win']);
    const tie = deal('10S 10H 8D 8C');
    expect(names(soundsForChange(state('r1', tie), state('r1', applyAction(tie, 'stand'))))).toEqual(['push']);
  });

  it('plays nothing more once a round is settled', () => {
    const done = state('r1', applyAction(deal('10S 10H 8D 8C'), 'stand'));
    expect(soundsForChange(done, done)).toEqual([]);
  });

  it('spaces the sounds out in order', () => {
    const delays = soundsForChange(state(null, null), state('r1', deal('AS 9H KD 7C'))).map((s) => s.delay);
    expect(delays).toEqual([...delays].sort((a, b) => a - b));
  });
});

describe('shouldReload', () => {
  it('reloads once into a newer build', () => {
    expect(shouldReload('b2', 'b1', null)).toBe(true);
    expect(shouldReload('b2', 'b1', 'b2')).toBe(false);
  });

  it('stays put on the same build or a bad answer', () => {
    expect(shouldReload('b1', 'b1', null)).toBe(false);
    expect(shouldReload(undefined, 'b1', null)).toBe(false);
    expect(shouldReload('', 'b1', null)).toBe(false);
    expect(shouldReload(42, 'b1', null)).toBe(false);
  });
});

describe('dealerReaction', () => {
  const view = (s: RoundState) => toPublicView(s);

  it('asks for a bet with no round', () => {
    expect(dealerReaction(null)).toEqual({ mood: 'idle', line: 'feeling lucky?' });
  });

  it('waits on the player mid-round', () => {
    expect(dealerReaction(view(deal('10S 9H 7D 8C'))).line).toBe('your move');
  });

  it('offers insurance or even money', () => {
    expect(dealerReaction(view(deal('10S AH 9D 7C'))).line).toBe('ace up. insurance?');
    expect(dealerReaction(view(deal('AS AH KD 7C'))).line).toBe('even money? safe paws');
  });

  it('is shocked by a player blackjack', () => {
    expect(dealerReaction(view(deal('AS 9H KD 7C'))).mood).toBe('shocked');
  });

  it('says he peeked when a ten showing hides a blackjack', () => {
    expect(dealerReaction(view(deal('10S KH 9D AC')))).toEqual({ mood: 'smug', line: 'peeked. blackjack. sorry!' });
  });

  it('is smug when his ace turns into blackjack', () => {
    expect(dealerReaction(view(applyAction(deal('10S AH 9D KC'), 'decline-insurance')))).toEqual({
      mood: 'smug',
      line: 'blackjack! house luck',
    });
  });

  it('calls a blackjack against blackjack a push, not a house win', () => {
    expect(dealerReaction(view(deal('AS KH KD AC')))).toEqual({ mood: 'shocked', line: 'double blackjack?! push' });
  });

  it('credits even money and paid insurance', () => {
    expect(dealerReaction(view(applyAction(deal('AS AH KD KC'), 'insurance'))).line).toBe('even money. smart');
    expect(dealerReaction(view(applyAction(deal('10S AH 9D KC'), 'insurance'))).line).toBe('insured. smart');
  });

  it("doesn't call it a push when split hands win and lose the same", () => {
    // Split jacks against the dealer's 19: J 3 9 busts, then J A makes 21 (not a blackjack) and wins 1:1.
    let s = deal('JH KC JS 9C 3D 9H AH');
    s = applyAction(s, 'split');
    s = applyAction(s, 'hit');
    const v = view(s);
    expect(v.phase).toBe('settled');
    expect(v.hands.map((h) => h.outcome)).toEqual(['lose', 'win']);
    expect(dealerReaction(v)).toEqual({ mood: 'idle', line: 'one up, one down. even' });
  });

  it('still calls a real tie a push', () => {
    expect(dealerReaction(view(applyAction(deal('10S 9H 9D 10C'), 'stand'))).line).toBe('push. go again?');
  });

  it('is annoyed when the player wins', () => {
    expect(dealerReaction(view(applyAction(deal('10S 9H 9D 8C'), 'stand'))).mood).toBe('annoyed');
  });

  it('gloats over a bust', () => {
    expect(dealerReaction(view(applyAction(deal('10S 10H 6D 6C KD'), 'hit')))).toEqual({
      mood: 'smug',
      line: 'bust. unlucky!',
    });
  });

  it('shrugs at a push and respects a surrender', () => {
    expect(dealerReaction(view(applyAction(deal('10S 10H 8D 8C'), 'stand'))).line).toBe('push. go again?');
    expect(dealerReaction(view(applyAction(deal('10S 10H 6D 7C'), 'surrender'))).line).toBe('wise retreat');
  });
});
