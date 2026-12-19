export interface RulesConfig {
  decks: number;
  /** Fraction of the shoe dealt before the cut card triggers a reshuffle. */
  penetration: number;
  /** false = dealer stands on soft 17 (S17). */
  dealerHitsSoft17: boolean;
  /** Profit multiple on a natural blackjack (1.5 = 3:2). */
  blackjackPayout: number;
  /** Most hands a player can have after splitting. */
  maxHands: number;
  doubleAfterSplit: boolean;
  resplitAces: boolean;
  lateSurrender: boolean;
  insurance: boolean;
  minBet: number;
}

export const DEFAULT_RULES: Readonly<RulesConfig> = Object.freeze({
  decks: 3,
  penetration: 0.75,
  dealerHitsSoft17: false,
  blackjackPayout: 1.5,
  maxHands: 4,
  doubleAfterSplit: true,
  resplitAces: false,
  lateSurrender: true,
  insurance: true,
  minBet: 1,
});
