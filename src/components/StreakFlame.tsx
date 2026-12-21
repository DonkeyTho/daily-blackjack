import { useId } from 'react';
import type { GameSnapshot } from '../lib/api.ts';
import { nextStreakTier, STREAK_TIERS, streakTier } from '../lib/streak.ts';

type Streak = GameSnapshot['player']['streak'];

const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

/** An animated flame with the streak inside it. Hover or focus it for what it means. */
export function StreakFlame({ streak }: { streak: Streak }) {
  const tipId = useId();
  const { days, playedToday, best } = streak;
  const tier = streakTier(days);
  const next = nextStreakTier(days);
  const atRisk = days > 0 && !playedToday;
  const state = days === 0 ? 'out' : atRisk ? 'at-risk' : 'lit';

  const label =
    days === 0
      ? 'No streak yet. Bet today to light the fire.'
      : `${days.toLocaleString()}-day streak${atRisk ? ', bet today to keep it' : ''}`;

  return (
    <span
      className={`streak streak-${tier?.key ?? 'none'} streak-${state}`}
      tabIndex={0}
      aria-label={label}
      aria-describedby={tipId}
    >
      <svg className="flame" viewBox="0 0 32 40" aria-hidden="true">
        <path
          className="flame-outer"
          d="M16 1c1.5 6.5 9 10.5 10.5 18.5C28 28 23 38 16 38S4 31.5 5 23.5c.6-4.8 3.6-7.6 5.4-11.2.6 3.2 1.8 5 3.6 6.2C13.5 11.5 14.5 6 16 1z"
        />
        <path className="flame-inner" d="M16 16c.8 3.6 5.4 6.4 5.4 11.4 0 4.8-2.6 8.6-5.4 8.6s-5.6-3.4-5.2-8c.3-3 2.2-4.4 3.2-6.4.4 1.6 1 2.6 2 3.2-.4-3 0-6 0-8.8z" />
      </svg>
      <span className={`streak-count num ${days >= 1000 ? 'is-4' : days >= 100 ? 'is-3' : ''}`}>{days}</span>

      <span className="streak-tip" role="tooltip" id={tipId}>
        <strong>{days === 0 ? 'Daily streak' : `${plural(days, 'day')} in a row`}</strong>
        <span>Bet any amount on a day (midnight to midnight ET) and the fire grows by one.</span>
        {days === 0 && <span className="streak-tip-alert">Play a hand today to light it.</span>}
        {atRisk && <span className="streak-tip-alert">You haven't bet today: play a hand before midnight ET or it goes out.</span>}
        {playedToday && days > 0 && <span className="streak-tip-ok">Today counted. Come back tomorrow to keep it going.</span>}
        <span className="streak-ladder" aria-label="Flame colours">
          {[...STREAK_TIERS].reverse().map((t) => (
            <span key={t.key} className={`streak-rung streak-${t.key} ${tier?.key === t.key ? 'is-current' : ''}`}>
              <i />
              {t.min === 365 ? '1 yr' : t.min}
            </span>
          ))}
        </span>
        {next && (
          <span className="hint">
            {plural(next.daysToGo, 'more day')} to {next.tier.name}.
          </span>
        )}
        {best > days && <span className="hint">Best: {plural(best, 'day')}.</span>}
      </span>
    </span>
  );
}
