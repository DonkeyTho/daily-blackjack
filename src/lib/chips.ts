export interface ChipDenomination {
  value: number;
  color: string;
}

/** Highest first. Colors are the theme's neon rims. */
export const DENOMINATIONS: readonly ChipDenomination[] = [
  { value: 500, color: '#b26bff' },
  { value: 100, color: '#f6ff3b' },
  { value: 25, color: '#3bff8f' },
  { value: 5, color: '#ff1f6b' },
  { value: 1, color: '#00f0ff' },
];

export interface ChipStackSpec extends ChipDenomination {
  count: number;
}

/**
 * Breaks an amount into the fewest chips, highest value first, the way a dealer would.
 * 137 → 1×100, 1×25, 2×5, 2×1.
 */
export function toChipStacks(amount: number): ChipStackSpec[] {
  let left = Math.max(0, Math.floor(amount));
  const stacks: ChipStackSpec[] = [];
  for (const d of DENOMINATIONS) {
    const count = Math.floor(left / d.value);
    if (count > 0) {
      stacks.push({ ...d, count });
      left -= count * d.value;
    }
  }
  return stacks;
}
