import type { CSSProperties } from 'react';
import { toChipStacks } from '../lib/chips.ts';

// Past this many, a stack is drawn at this height (the label shows the real amount).
const MAX_DRAWN = 8;

/** An amount drawn as side-on stacks of chips, one stack per denomination. */
export function ChipStacks({ amount, label = true }: { amount: number; label?: boolean }) {
  const stacks = toChipStacks(amount);
  if (stacks.length === 0) return null;

  return (
    <div className="chip-stacks" aria-label={`${amount} credits in chips`} role="img">
      {stacks.map((s) => {
        const drawn = Math.min(s.count, MAX_DRAWN);
        return (
          <div key={s.value} className="chip-stack" style={{ '--chip': s.color } as CSSProperties} title={`${s.count} × ${s.value}`}>
            {Array.from({ length: drawn - 1 }, (_, i) => (
              <div key={i} className="chip-edge" />
            ))}
            <div className="chip-top" data-value={s.value} />
          </div>
        );
      })}
      {label && <span className="sr-only">{amount}</span>}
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
      <span>{value}</span>
    </button>
  );
}
