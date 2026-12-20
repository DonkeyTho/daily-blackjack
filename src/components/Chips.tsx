import type { CSSProperties } from 'react';
import { chipLabel, toChipStacks, type ChipStackSpec } from '../lib/chips.ts';

// Chip geometry, in SVG units: a flat cylinder seen from slightly above.
const RX = 22; // half the chip's width
const RY = 8; // half the height of its top face
const EDGE = 5; // how thick one chip looks from the side
const PAD = 3;

/**
 * An amount drawn as stacks of chips, one stack per denomination, bottom chip first.
 * Stacks are capped in height (see MAX_DRAWN_PER_STACK); a capped stack shows its real count.
 */
export function ChipStacks({ amount }: { amount: number }) {
  const stacks = toChipStacks(amount);
  if (stacks.length === 0) return null;

  return (
    <div className="chip-stacks" role="img" aria-label={`${amount.toLocaleString()} credits in chips`}>
      {stacks.map((s) => (
        <ChipStack key={s.value} stack={s} />
      ))}
    </div>
  );
}

function ChipStack({ stack }: { stack: ChipStackSpec }) {
  const width = RX * 2 + PAD * 2;
  const height = RY * 2 + EDGE * stack.drawn + PAD * 2;
  const cx = width / 2;
  // Centre of the bottom chip's top face.
  const baseY = height - PAD - RY - EDGE;

  return (
    <div className="chip-stack" style={{ '--chip': stack.color } as CSSProperties} title={`${stack.count} × ${stack.value}`}>
      {stack.count > stack.drawn && <span className="chip-count">×{stack.count.toLocaleString()}</span>}
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        {Array.from({ length: stack.drawn }, (_, i) => {
          const top = baseY - i * EDGE;
          return (
            <g key={i}>
              {/* side of the chip, with edge spots */}
              <path
                d={`M${cx - RX} ${top} v${EDGE} a${RX} ${RY} 0 0 0 ${RX * 2} 0 v${-EDGE} Z`}
                className="chip-side"
              />
              <path
                d={`M${cx - RX} ${top + EDGE / 2} a${RX} ${RY} 0 0 0 ${RX * 2} 0`}
                className="chip-spots"
                strokeWidth={EDGE - 1.5}
              />
              <ellipse cx={cx} cy={top} rx={RX} ry={RY} className="chip-face" />
            </g>
          );
        })}
        {/* the top chip's face: inlay ring and value */}
        <ellipse cx={cx} cy={baseY - (stack.drawn - 1) * EDGE} rx={RX - 5} ry={RY - 2.5} className="chip-inlay" />
        <text x={cx} y={baseY - (stack.drawn - 1) * EDGE + 2.6} className="chip-value">
          {chipLabel(stack.value)}
        </text>
      </svg>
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
