/** Daily credits reset at midnight in this zone (matches public.utc_today() in the database). */
export const RESET_ZONE = 'America/New_York';
export const RESET_ZONE_LABEL = 'ET';

const parts = new Intl.DateTimeFormat('en-US', {
  timeZone: RESET_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

/** The wall-clock time in RESET_ZONE at `instant`, as if it were UTC. */
function zonedWallTime(instant: number): { ms: number; y: number; m: number; d: number } {
  const p: Partial<Record<Intl.DateTimeFormatPartTypes, number>> = {};
  for (const x of parts.formatToParts(instant)) p[x.type] = Number(x.value);
  const [y, m, d] = [p.year ?? 1970, p.month ?? 1, p.day ?? 1];
  const ms = Date.UTC(y, m - 1, d, p.hour ?? 0, p.minute ?? 0, p.second ?? 0);
  return { ms, y, m, d };
}

/** The zone's offset from UTC at `instant`, in ms (e.g. −5h for EST). */
function offsetAt(instant: number): number {
  return zonedWallTime(instant).ms - Math.floor(instant / 1000) * 1000;
}

/** Milliseconds until the next midnight in RESET_ZONE. Handles daylight-saving days. */
export function msUntilReset(now = Date.now()): number {
  const { y, m, d } = zonedWallTime(now);
  const midnightWall = Date.UTC(y, m - 1, d + 1);
  // Convert wall time to an instant with the offset in force at that moment.
  let instant = midnightWall - offsetAt(midnightWall);
  instant = midnightWall - offsetAt(instant);
  return instant - now;
}
