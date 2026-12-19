export interface ChipDenomination {
  value: number;
  color: string;
}

/** Highest first. Colors are the theme's neon rims. */
export const DENOMINATIONS: readonly ChipDenomination[] = [
  { value: 10000, color: '#ffffff' },
  { value: 1000, color: '#ff8a3d' },
  { value: 500, color: '#b26bff' },
  { value: 100, color: '#f6ff3b' },
  { value: 25, color: '#3bff8f' },
  { value: 5, color: '#ff1f6b' },
  { value: 1, color: '#00f0ff' },
];

/** The chips offered as bet buttons, smallest first. */
export const BET_CHIPS = DENOMINATIONS.filter((d) => d.value <= 1000).reverse();

/** The most chips drawn in one stack; a taller stack gets a "×N" badge instead. */
export const MAX_DRAWN_PER_STACK = 8;

export interface ChipStackSpec extends ChipDenomination {
  /** How many chips of this value the amount needs. */
  count: number;
  /** How many to draw on screen (never more than MAX_DRAWN_PER_STACK). */
  drawn: number;
}

/**
 * Breaks an amount into the fewest chips, highest value first, the way a dealer would.
 * 137 → 1×100, 1×25, 2×5, 2×1. However large the amount, at most
 * DENOMINATIONS.length × MAX_DRAWN_PER_STACK chips are drawn.
 */
export function toChipStacks(amount: number): ChipStackSpec[] {
  let left = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  const stacks: ChipStackSpec[] = [];
  for (const d of DENOMINATIONS) {
    const count = Math.floor(left / d.value);
    if (count > 0) {
      stacks.push({ ...d, count, drawn: Math.min(count, MAX_DRAWN_PER_STACK) });
      left -= count * d.value;
    }
  }
  return stacks;
}

/** A chip's face label: 1, 25, 500, 1K, 10K. */
export function chipLabel(value: number): string {
  return value >= 1000 ? `${value / 1000}K` : String(value);
}
