import type { CSSProperties } from 'react';
import { chipLabel, toChipStacks } from '../lib/chips.ts';

/**
 * An amount drawn as side-on stacks of chips, one stack per denomination.
 * Stacks are capped in height (see MAX_DRAWN_PER_STACK); a capped stack shows its real count.
 */
export function ChipStacks({ amount }: { amount: number }) {
  const stacks = toChipStacks(amount);
  if (stacks.length === 0) return null;

  return (
    <div className="chip-stacks" role="img" aria-label={`${amount.toLocaleString()} credits in chips`}>
      {stacks.map((s) => (
        <div key={s.value} className="chip-stack" style={{ '--chip': s.color } as CSSProperties} title={`${s.count} × ${s.value}`}>
          {Array.from({ length: s.drawn - 1 }, (_, i) => (
            <div key={i} className="chip-edge" />
          ))}
          <div className="chip-top" data-value={chipLabel(s.value)} />
          {s.count > s.drawn && <span className="chip-count">×{s.count.toLocaleString()}</span>}
        </div>
      ))}
    </div>
  );
}

/** A chip seen from above, used to add to the bet. */
export function ChipButton({
  value,
  color,
  onClick,
  disabled,
}: {
  value: number;
  color: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="chip-btn"
      style={{ '--chip': color } as CSSProperties}
      onClick={onClick}
      disabled={disabled}
      aria-label={`Add ${value} to bet`}
    >
      <span>{chipLabel(value)}</span>
    </button>
  );
}
