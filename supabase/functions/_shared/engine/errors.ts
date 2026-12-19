export type RuleErrorCode =
  | 'INVALID_AMOUNT'
  | 'INSUFFICIENT_CREDITS'
  | 'BET_TOO_SMALL'
  | 'ILLEGAL_ACTION'
  | 'ROUND_OVER';

/** A move the rules don't allow. The server turns these into 4xx responses. */
export class RuleError extends Error {
  readonly code: RuleErrorCode;

  constructor(code: RuleErrorCode, message: string) {
    super(message);
    this.name = 'RuleError';
    this.code = code;
  }
}
