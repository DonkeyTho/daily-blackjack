import { isTenValue, rankValue, type Card } from './cards.ts';
import { RuleError } from './errors.ts';
import { handValue, isTwoCardTwentyOne } from './hand.ts';
import { cryptoRandomInt, type RandomInt } from './random.ts';
import { DEFAULT_RULES, type RulesConfig } from './rules.ts';
import { cardsRemaining, createShoe, drawCard, needsReshuffle, type Shoe } from './shoe.ts';
import { fund, payToBank, totalCredits, type Funding, type Wallet } from './wallet.ts';

export type Phase = 'insurance' | 'player' | 'settled';
export type HandStatus = 'playing' | 'stood' | 'bust' | 'surrendered' | 'blackjack';
export type Outcome = 'blackjack' | 'win' | 'push' | 'lose' | 'surrender';
export type ActionType = 'hit' | 'stand' | 'double' | 'split' | 'surrender' | 'insurance' | 'decline-insurance';

export interface PlayerHand {
  cards: Card[];
  /** Total stake on this hand, including a double. */
  bet: number;
  doubled: boolean;
  fromSplit: boolean;
  splitAces: boolean;
  status: HandStatus;
  outcome: Outcome | null;
  /** Credits returned to the bank when the round settles (stake included). */
  payout: number;
}

export interface InsuranceBet {
  bet: number;
  payout: number;
}

/**
 * Full round state, including the shoe. Lives on the server only: send clients `toPublicView(state)`.
 * Plain JSON so it can be stored in a database column as-is.
 */
export interface RoundState {
  rules: RulesConfig;
  phase: Phase;
  shoe: Shoe;
  wallet: Wallet;
  dealer: Card[];
  hands: PlayerHand[];
  activeHand: number;
  insuranceOffered: boolean;
  insurance: InsuranceBet | null;
  /** The player took even money on a blackjack: paid 1:1 whatever the dealer has. Optional for older saved rounds. */
  evenMoney?: boolean;
  dealerBlackjack: boolean;
  /** Where every credit staked this round came from. */
  wagered: Funding;
  /** Credits returned to the bank this round. */
  returned: number;
  /** True if the shoe was reshuffled before this round was dealt. */
  reshuffled: boolean;
}

export interface StartRoundInput {
  wallet: Wallet;
  /** The player's saved shoe, or null for a fresh one. */
  shoe: Shoe | null;
  bet: number;
  rules?: RulesConfig;
  randomInt?: RandomInt;
}

// ---------------------------------------------------------------------------
// Starting a round
// ---------------------------------------------------------------------------

export function startRound(input: StartRoundInput): RoundState {
  const rules = { ...(input.rules ?? DEFAULT_RULES) };
  const wallet = { ...input.wallet };
  const { bet } = input;

  for (const amount of [wallet.daily, wallet.bank]) {
    if (!Number.isSafeInteger(amount) || amount < 0) throw new RuleError('INVALID_AMOUNT', 'Wallet amounts must be whole numbers');
  }
  if (!Number.isSafeInteger(bet)) throw new RuleError('INVALID_AMOUNT', 'Bet must be a whole number');
  if (bet < rules.minBet) throw new RuleError('BET_TOO_SMALL', `Minimum bet is ${rules.minBet}`);
  if (bet > totalCredits(wallet)) throw new RuleError('INSUFFICIENT_CREDITS', 'Not enough credits');

  let shoe = input.shoe ? structuredClone(input.shoe) : null;
  const reshuffled = !shoe || needsReshuffle(shoe);
  if (!shoe || reshuffled) shoe = createShoe(rules.decks, rules.penetration, input.randomInt ?? cryptoRandomInt);

  const funding = fund(wallet, bet);
  const state: RoundState = {
    rules,
    phase: 'player',
    shoe,
    wallet,
    dealer: [],
    hands: [newHand([], bet)],
    activeHand: 0,
    insuranceOffered: false,
    insurance: null,
    dealerBlackjack: false,
    wagered: { ...funding },
    returned: 0,
    reshuffled,
  };

  // Deal order: player, dealer up card, player, dealer hole card.
  const hand = state.hands[0]!;
  hand.cards.push(drawCard(shoe));
  state.dealer.push(drawCard(shoe));
  hand.cards.push(drawCard(shoe));
  state.dealer.push(drawCard(shoe));

  if (rules.insurance && upCard(state).rank === 'A') {
    state.phase = 'insurance';
    state.insuranceOffered = true;
    return state;
  }
  resolveOpening(state);
  return state;
}

// ---------------------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------------------

/** Applies one action and returns the new state. The input state is not modified. */
export function applyAction(current: RoundState, action: ActionType): RoundState {
  const state = structuredClone(current);
  if (state.phase === 'settled') throw new RuleError('ROUND_OVER', 'The round is already over');
  if (!legalActions(state).includes(action)) {
    throw new RuleError('ILLEGAL_ACTION', `"${action}" is not allowed right now`);
  }

  switch (action) {
    case 'insurance': {
      // On a blackjack this is even money: no extra stake, the hand is paid 1:1 at once.
      if (isTwoCardTwentyOne(state.hands[0]!.cards)) {
        state.evenMoney = true;
        resolveOpening(state);
        return state;
      }
      const cost = insuranceCost(state);
      addFunding(state, fund(state.wallet, cost));
      state.insurance = { bet: cost, payout: 0 };
      resolveOpening(state);
      return state;
    }
    case 'decline-insurance':
      resolveOpening(state);
      return state;
    case 'hit': {
      const hand = activeHand(state);
      hand.cards.push(drawCard(state.shoe));
      const { total } = handValue(hand.cards);
      if (total > 21) hand.status = 'bust';
      else if (total === 21) hand.status = 'stood';
      break;
    }
    case 'stand':
      activeHand(state).status = 'stood';
      break;
    case 'double': {
      const hand = activeHand(state);
      addFunding(state, fund(state.wallet, hand.bet));
      hand.bet *= 2;
      hand.doubled = true;
      hand.cards.push(drawCard(state.shoe));
      hand.status = handValue(hand.cards).total > 21 ? 'bust' : 'stood';
      break;
    }
    case 'split': {
      const hand = activeHand(state);
      addFunding(state, fund(state.wallet, hand.bet));
      const moved = hand.cards.pop()!;
      const aces = moved.rank === 'A';
      hand.fromSplit = true;
      hand.splitAces = aces;
      hand.status = 'playing';
      const sibling = newHand([moved], hand.bet);
      sibling.fromSplit = true;
      sibling.splitAces = aces;
      state.hands.splice(state.activeHand + 1, 0, sibling);
      break;
    }
    case 'surrender':
      activeHand(state).status = 'surrendered';
      break;
  }

  continuePlay(state);
  return state;
}

/** Every action the player may take right now. The server rejects anything else. */
export function legalActions(state: RoundState): ActionType[] {
  if (state.phase === 'settled') return [];
  if (state.phase === 'insurance') {
    // Even money costs nothing extra, so it's always on offer; insurance needs half the bet in spare credits.
    if (isTwoCardTwentyOne(state.hands[0]!.cards)) return ['insurance', 'decline-insurance'];
    return canAffordInsurance(state) ? ['insurance', 'decline-insurance'] : ['decline-insurance'];
  }

  const hand = activeHand(state);
  if (hand.status !== 'playing') return [];
  const { rules } = state;
  const canAfford = hand.bet <= totalCredits(state.wallet);
  const twoCards = hand.cards.length === 2;
  const actions: ActionType[] = [];

  const canSplit =
    twoCards &&
    canAfford &&
    rankValue(hand.cards[0]!.rank) === rankValue(hand.cards[1]!.rank) &&
    state.hands.length < rules.maxHands &&
    (!hand.splitAces || rules.resplitAces);

  // A split-ace hand only stays open when it can be split again; it can't be hit or doubled.
  if (hand.splitAces) return canSplit ? ['split', 'stand'] : ['stand'];

  actions.push('hit', 'stand');
  if (twoCards && canAfford && (!hand.fromSplit || rules.doubleAfterSplit)) actions.push('double');
  if (canSplit) actions.push('split');
  // Surrender gives back half the bet, rounded down: on a 1-credit bet that is nothing, so it isn't offered.
  if (rules.lateSurrender && twoCards && state.hands.length === 1 && !hand.fromSplit && hand.bet >= 2) {
    actions.push('surrender');
  }
  return actions;
}

// ---------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------

function newHand(cards: Card[], bet: number): PlayerHand {
  return { cards, bet, doubled: false, fromSplit: false, splitAces: false, status: 'playing', outcome: null, payout: 0 };
}

function upCard(state: RoundState): Card {
  return state.dealer[0]!;
}

function activeHand(state: RoundState): PlayerHand {
  return state.hands[state.activeHand]!;
}

function insuranceCost(state: RoundState): number {
  return Math.floor(state.hands[0]!.bet / 2);
}

function canAffordInsurance(state: RoundState): boolean {
  const cost = insuranceCost(state);
  return cost >= 1 && cost <= totalCredits(state.wallet);
}

function addFunding(state: RoundState, funding: Funding): void {
  state.wagered.fromDaily += funding.fromDaily;
  state.wagered.fromBank += funding.fromBank;
}

/**
 * Runs once the opening deal is done (and any insurance decision is made):
 * the dealer peeks, insurance is decided, and naturals end the round at once.
 */
function resolveOpening(state: RoundState): void {
  const up = upCard(state);
  // Only an ace or ten-value up card can make a dealer blackjack, so this is the peek.
  state.dealerBlackjack = (up.rank === 'A' || isTenValue(up)) && isTwoCardTwentyOne(state.dealer);

  if (state.insurance) {
    // Insurance pays 2:1, so a winning bet returns three times its stake.
    state.insurance.payout = state.dealerBlackjack ? state.insurance.bet * 3 : 0;
    payToBank(state.wallet, state.insurance.payout);
    state.returned += state.insurance.payout;
  }

  const hand = state.hands[0]!;
  if (isTwoCardTwentyOne(hand.cards)) hand.status = 'blackjack';

  if (state.dealerBlackjack || hand.status === 'blackjack') {
    settle(state);
    return;
  }
  state.phase = 'player';
}

/** Moves play forward until the player has a decision to make, or plays the dealer and settles. */
function continuePlay(state: RoundState): void {
  const { rules } = state;
  while (state.activeHand < state.hands.length) {
    const hand = activeHand(state);

    if (hand.cards.length === 1) {
      // A split hand gets its second card when play reaches it.
      const card = drawCard(state.shoe);
      hand.cards.push(card);
      if (hand.splitAces) {
        const canResplit = rules.resplitAces && card.rank === 'A' && state.hands.length < rules.maxHands;
        hand.status = canResplit ? 'playing' : 'stood';
      } else if (handValue(hand.cards).total === 21) {
        hand.status = 'stood';
      }
    }

    if (hand.status === 'playing') return;
    state.activeHand++;
  }

  playDealer(state);
  settle(state);
}

export function dealerShouldHit(cards: readonly Card[], rules: RulesConfig): boolean {
  const { total, soft } = handValue(cards);
  return total < 17 || (total === 17 && soft && rules.dealerHitsSoft17);
}

function playDealer(state: RoundState): void {
  // The dealer only draws if some hand is still waiting to be compared.
  if (!state.hands.some((h) => h.status === 'stood')) return;
  while (dealerShouldHit(state.dealer, state.rules)) state.dealer.push(drawCard(state.shoe));
}

function settle(state: RoundState): void {
  const dealerTotal = handValue(state.dealer).total;
  const dealerBust = dealerTotal > 21;

  for (const hand of state.hands) {
    const total = handValue(hand.cards).total;
    let outcome: Outcome;
    let payout: number;

    if (hand.status === 'surrendered') {
      outcome = 'surrender';
      payout = Math.floor(hand.bet / 2);
    } else if (hand.status === 'bust') {
      outcome = 'lose';
      payout = 0;
    } else if (hand.status === 'blackjack' && state.evenMoney) {
      outcome = 'win';
      payout = hand.bet * 2;
    } else if (hand.status === 'blackjack') {
      if (state.dealerBlackjack) {
        outcome = 'push';
        payout = hand.bet;
      } else {
        outcome = 'blackjack';
        payout = hand.bet + Math.floor(hand.bet * state.rules.blackjackPayout);
      }
    } else if (state.dealerBlackjack) {
      outcome = 'lose';
      payout = 0;
    } else if (dealerBust || total > dealerTotal) {
      outcome = 'win';
      payout = hand.bet * 2;
    } else if (total === dealerTotal) {
      outcome = 'push';
      payout = hand.bet;
    } else {
      outcome = 'lose';
      payout = 0;
    }

    hand.outcome = outcome;
    hand.payout = payout;
    payToBank(state.wallet, payout);
    state.returned += payout;
  }
  state.phase = 'settled';
}

// ---------------------------------------------------------------------------
// What the client is allowed to see
// ---------------------------------------------------------------------------

export interface PublicHand {
  cards: Card[];
  total: number;
  soft: boolean;
  bet: number;
  doubled: boolean;
  status: HandStatus;
  outcome: Outcome | null;
  payout: number;
}

export interface PublicRoundView {
  phase: Phase;
  wallet: Wallet;
  /** The hole card is null until the round is over. */
  dealer: (Card | null)[];
  /** Total of the cards the player can see. */
  dealerTotal: number;
  hands: PublicHand[];
  activeHand: number;
  legalActions: ActionType[];
  insurance: InsuranceBet | null;
  /** Insurance offered while holding a blackjack is called "even money". */
  evenMoneyOffer: boolean;
  /** Even money was taken this round. */
  evenMoney: boolean;
  /** In the insurance phase: what insurance would cost (half the bet). */
  insuranceCost: number;
  dealerBlackjack: boolean;
  wagered: Funding;
  returned: number;
  cardsRemaining: number;
  reshuffled: boolean;
}

/** Strips everything the player must not see: the shoe and, until the round ends, the hole card. */
export function toPublicView(state: RoundState): PublicRoundView {
  const revealed = state.phase === 'settled';
  const dealer = revealed ? [...state.dealer] : [state.dealer[0]!, null];
  const visibleDealer = dealer.filter((c): c is Card => c !== null);

  return {
    phase: state.phase,
    wallet: { ...state.wallet },
    dealer,
    dealerTotal: handValue(visibleDealer).total,
    hands: state.hands.map((h) => {
      const { total, soft } = handValue(h.cards);
      return {
        cards: [...h.cards],
        total,
        soft,
        bet: h.bet,
        doubled: h.doubled,
        status: h.status,
        outcome: h.outcome,
        payout: h.payout,
      };
    }),
    activeHand: state.activeHand,
    legalActions: legalActions(state),
    insurance: state.insurance ? { ...state.insurance } : null,
    evenMoneyOffer: state.phase === 'insurance' && isTwoCardTwentyOne(state.hands[0]!.cards),
    evenMoney: state.evenMoney === true,
    insuranceCost: state.phase === 'insurance' ? insuranceCost(state) : 0,
    dealerBlackjack: revealed && state.dealerBlackjack,
    wagered: { ...state.wagered },
    returned: state.returned,
    cardsRemaining: cardsRemaining(state.shoe),
    reshuffled: state.reshuffled,
  };
}
