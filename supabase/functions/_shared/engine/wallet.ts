import { RuleError } from './errors.ts';

/**
 * A player's credits. Daily credits are use-it-or-lose-it; the bank is the score.
 * All amounts are whole credits.
 */
export interface Wallet {
  daily: number;
  bank: number;
}

export interface Funding {
  fromDaily: number;
  fromBank: number;
}

export function totalCredits(wallet: Wallet): number {
  return wallet.daily + wallet.bank;
}

/**
 * Takes `amount` out of the wallet, daily credits first, then the bank.
 * Daily credits expire anyway, so spending them first is always in the player's favour.
 * Mutates the wallet.
 */
export function fund(wallet: Wallet, amount: number): Funding {
  if (!Number.isInteger(amount) || amount <= 0) throw new RuleError('INVALID_AMOUNT', 'Amount must be a positive whole number');
  if (amount > totalCredits(wallet)) throw new RuleError('INSUFFICIENT_CREDITS', 'Not enough credits');
  const fromDaily = Math.min(wallet.daily, amount);
  const fromBank = amount - fromDaily;
  wallet.daily -= fromDaily;
  wallet.bank -= fromBank;
  return { fromDaily, fromBank };
}

/** Everything a hand returns (wins, pushes, surrenders, insurance) goes to the bank. Mutates the wallet. */
export function payToBank(wallet: Wallet, amount: number): void {
  if (!Number.isInteger(amount) || amount < 0) throw new RuleError('INVALID_AMOUNT', 'Payout must be a non-negative whole number');
  wallet.bank += amount;
}
