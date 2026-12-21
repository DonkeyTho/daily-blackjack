import { describe, expect, it } from 'vitest';
import { nextStreakTier, streakTier } from './streak.ts';

describe('streak tiers', () => {
  it.each([
    [0, null],
    [1, 'ember'],
    [2, 'ember'],
    [3, 'spark'],
    [6, 'spark'],
    [7, 'blaze'],
    [14, 'inferno'],
    [30, 'inferno'],
    [31, 'plasma'],
    [100, 'supernova'],
    [364, 'supernova'],
    [365, 'eternal'],
    [1000, 'eternal'],
  ])('%i days is %s', (days, key) => {
    expect(streakTier(days)?.key ?? null).toBe(key);
  });

  it('says how far the next colour is', () => {
    expect(nextStreakTier(0)).toMatchObject({ tier: { key: 'ember' }, daysToGo: 1 });
    expect(nextStreakTier(5)).toMatchObject({ tier: { key: 'blaze' }, daysToGo: 2 });
    expect(nextStreakTier(365)).toBeNull();
  });
});
