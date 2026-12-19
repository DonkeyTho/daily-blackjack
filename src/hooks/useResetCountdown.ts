import { useEffect, useState } from 'react';
import { msUntilReset } from '../lib/reset-time.ts';

function format(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

/** Time left until daily credits reset (midnight US Eastern), updated every second. */
export function useResetCountdown(): string {
  const [left, setLeft] = useState(() => msUntilReset());
  useEffect(() => {
    const id = setInterval(() => setLeft(msUntilReset()), 1000);
    return () => clearInterval(id);
  }, []);
  return format(left);
}
