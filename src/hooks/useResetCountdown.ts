import { useEffect, useState } from 'react';
import { msUntilReset } from '../lib/reset-time.ts';

const pad = (n: number) => String(n).padStart(2, '0');

/** "5h 02m 09s", or as a clock, "05:02:09". */
export function formatCountdown(ms: number, style: 'words' | 'clock' = 'words'): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return style === 'clock' ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${h}h ${pad(m)}m ${pad(s)}s`;
}

/** Time left until daily credits reset (midnight US Eastern), updated every second. */
export function useResetCountdown(style: 'words' | 'clock' = 'words'): string {
  const [left, setLeft] = useState(() => msUntilReset());
  useEffect(() => {
    const id = setInterval(() => setLeft(msUntilReset()), 1000);
    return () => clearInterval(id);
  }, []);
  return formatCountdown(left, style);
}
