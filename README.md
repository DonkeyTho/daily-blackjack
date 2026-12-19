# Daily Blackjack

[![CI](https://github.com/DonkeyTho/daily-blackjack/actions/workflows/ci.yml/badge.svg)](https://github.com/DonkeyTho/daily-blackjack/actions/workflows/ci.yml)

A free-to-play daily blackjack game with global leaderboards. Everyone gets **100 credits a day**: play them, bank your winnings, and climb the board.

> 🚧 In development. The rules engine is done; the backend and table UI are next.

## How it works

- **100 daily credits** at midnight UTC. Unused daily credits expire. They don't stack.
- **Your bank is your score.** Anything a hand returns (wins, pushes, surrenders, insurance) goes to the bank.
- **Bet daily credits, banked credits, or both.** Bets use daily credits first. No table maximum: go all in if you dare.
- **Two leaderboards**
  - **All-Time Greats**: the highest bank anyone has ever reached.
  - **Current Leaders**: the biggest banks right now.

## Table rules

| Rule | Setting |
|---|---|
| Decks | 3, reshuffled at 75% penetration |
| Dealer | Stands on soft 17, peeks for blackjack |
| Blackjack | Pays 3:2 (rounded down to whole credits) |
| Double down | Any first two cards, including after a split |
| Split | Up to 4 hands; split aces get one card each, no re-split |
| Surrender | Late surrender, returns half the bet |
| Insurance | Offered on a dealer ace, pays 2:1 (even money on a blackjack) |

## Architecture

The server runs the game. The browser only sends moves (`hit`, `stand`, …) and draws the state it gets back. It never sees the shoe or the dealer's hole card, so scores can't be faked from DevTools.

```
React (GitHub Pages) ──moves──▶ Supabase Edge Function ──▶ Postgres
        ▲                         runs src/engine            wallet, shoe, rounds
        └──── public view ◀──────  (hole card hidden)
```

| Layer | Tech |
|---|---|
| Frontend | React, TypeScript, Vite, hosted on GitHub Pages |
| Auth | Supabase Auth (GitHub / Google OAuth) |
| Backend | Supabase Edge Functions (Deno) + Postgres with row-level security |
| Tests / CI | Vitest, ESLint, GitHub Actions |

### The engine (`src/engine`)

Pure TypeScript with no dependencies, so the same code runs in the browser, in Node tests and in the Deno edge function.

- `startRound()` and `applyAction()` are pure: they return a new state and never modify their input. Each round can be stored as JSON and replayed.
- `legalActions()` is the single source of truth for what a player may do; anything else throws a `RuleError`.
- `toPublicView()` strips the shoe and hole card before anything reaches the client.
- Shuffling uses Fisher–Yates with `crypto.getRandomValues` and rejection sampling, so there's no modulo bias.
- Tests use stacked shoes for exact scenarios, plus a randomized check that credits are never created or destroyed across thousands of rounds.

## Development

```bash
npm install
npm run dev            # start the app
npm test               # run the engine tests
npm run test:coverage  # with coverage
npm run lint && npm run typecheck && npm run build
```

## License

[MIT](LICENSE)
