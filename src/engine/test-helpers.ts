import { parseCard } from './cards.ts';
import { startRound, type RoundState } from './round.ts';
import { DEFAULT_RULES, type RulesConfig } from './rules.ts';
import { stackedShoe } from './shoe.ts';
import type { Wallet } from './wallet.ts';

/**
 * Starts a round on a stacked shoe. Cards are dealt in this order:
 * player, dealer up, player, dealer hole, then every later draw in sequence.
 */
export function deal(
  codes: string,
  opts: { bet?: number; wallet?: Wallet; rules?: Partial<RulesConfig> } = {},
): RoundState {
  const cards = codes.split(/\s+/).filter(Boolean).map(parseCard);
  return startRound({
    wallet: opts.wallet ?? { daily: 100, bank: 0 },
    shoe: stackedShoe(cards),
    bet: opts.bet ?? 10,
    rules: { ...DEFAULT_RULES, ...opts.rules },
  });
}
