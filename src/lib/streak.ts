/** The flame changes colour as the streak grows. Highest first. */
export const STREAK_TIERS = [
  { min: 365, name: 'Eternal', key: 'eternal' },
  { min: 100, name: 'Supernova', key: 'supernova' },
  { min: 31, name: 'Plasma', key: 'plasma' },
  { min: 14, name: 'Inferno', key: 'inferno' },
  { min: 7, name: 'Blaze', key: 'blaze' },
  { min: 3, name: 'Spark', key: 'spark' },
  { min: 1, name: 'Ember', key: 'ember' },
] as const;

export type StreakTier = (typeof STREAK_TIERS)[number];

export function streakTier(days: number): StreakTier | null {
  return STREAK_TIERS.find((t) => days >= t.min) ?? null;
}

/** The next colour up and how far away it is, or null at the top. */
export function nextStreakTier(days: number): { tier: StreakTier; daysToGo: number } | null {
  const next = [...STREAK_TIERS].reverse().find((t) => t.min > days);
  return next ? { tier: next, daysToGo: next.min - days } : null;
}
