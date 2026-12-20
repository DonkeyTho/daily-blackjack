import { useEffect, useRef } from 'react';
import type { PublicRoundView } from '@engine';
import { soundsForChange, tableSoundState, type TableSoundState } from '../lib/round-sounds.ts';
import { play } from '../lib/sound.ts';

/** Plays deal and outcome sounds as the round on the table changes. */
export function useTableSounds(roundId: string | null, round: PublicRoundView | null) {
  const prev = useRef<TableSoundState | null>(null);
  const next = tableSoundState(roundId, round);
  const key = JSON.stringify(next);

  useEffect(() => {
    const current = JSON.parse(key) as TableSoundState;
    for (const s of soundsForChange(prev.current, current)) play(s.name, s.delay);
    prev.current = current;
  }, [key]);
}
