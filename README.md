# Daily Blackjack

[![CI](https://github.com/DonkeyTho/daily-blackjack/actions/workflows/ci.yml/badge.svg)](https://github.com/DonkeyTho/daily-blackjack/actions/workflows/ci.yml)
[![Deploy](https://github.com/DonkeyTho/daily-blackjack/actions/workflows/deploy.yml/badge.svg)](https://github.com/DonkeyTho/daily-blackjack/actions/workflows/deploy.yml)

**▶ Play: [donkeytho.github.io/daily-blackjack](https://donkeytho.github.io/daily-blackjack/)**

A free-to-play daily blackjack game with global leaderboards. Everyone gets **100 credits a day**: play them, bank your winnings, and climb the board.

> 🚧 In development. It's playable now; the leaderboard screen and visual polish are next.

## How it works

- **100 daily credits** at midnight Eastern time (New York, so it follows daylight saving). Unused daily credits expire. They don't stack.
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
React (GitHub Pages) ──moves──▶ Edge Function `game` ──────────▶ Postgres
        ▲                        checks the token,               start_round / advance_round
        │                        runs the engine                 (atomic, compare-and-swap)
        └──── public view ◀───── (shoe + hole card stripped)

React ──────────── reads ────────────────────────────────────▶ leaderboard views (public)
```

| Layer | Tech |
|---|---|
| Frontend | React, TypeScript, Vite, hosted on GitHub Pages |
| Auth | Supabase Auth (GitHub / Google OAuth) |
| Backend | Supabase Edge Functions (Deno) + Postgres with row-level security |
| Tests / CI | Vitest, ESLint, GitHub Actions (CI on every PR, deploy to Pages on every merge) |

### Project layout

```
src/                              React app (imports the engine as @engine)
supabase/
  functions/_shared/engine/       blackjack rules engine (shared by server and app)
  functions/game/                 the game Edge Function
    handler.ts                    request handling, independent of Deno and Supabase
    index.ts                      HTTP, CORS and auth wrapper (Deno)
  migrations/                     database schema, security rules, game functions, leaderboards
  tests/                          database and handler tests on an in-memory Postgres
```

### The engine (`supabase/functions/_shared/engine`)

Pure TypeScript with no dependencies, so the same code runs in the browser, in Node tests and in the Deno Edge Function.

- `startRound()` and `applyAction()` are pure: they return a new state and never modify their input. Each round can be stored as JSON and replayed.
- `legalActions()` is the single source of truth for what a player may do; anything else throws a `RuleError`.
- `toPublicView()` strips the shoe and hole card before anything reaches the client.
- Shuffling uses Fisher–Yates with `crypto.getRandomValues` and rejection sampling, so there's no modulo bias.
- Tests use stacked shoes for exact scenarios, plus a randomized check that credits are never created or destroyed across thousands of rounds.

### The database (`supabase/migrations`)

- **Row-level security on every table.** The browser can read the two leaderboard views and nothing else. It can't write anything, and it can never read the shoe.
- **All writes go through the `game` function**, which saves with the service role by calling Postgres functions (`start_round`, `advance_round`). Each save runs in one transaction.
- **Compare-and-swap wallets.** A save names the bank and daily balance it expects to replace, and the round version it expects to advance. If anything changed in between (a double-click, two tabs), the save fails with a 409 instead of paying out twice.
- **Peak tracking happens in the same update as the bank**, so the All-Time Greats board can't miss a peak.
- **Daily credits need no cron job.** Each player's row for the day (New York date) is created on their first deal.
- **Usernames are filtered** in the `game` function (`username.ts`): slurs and profanity are caught through spacing, repeated letters and look-alike digits, while short words that hide inside innocent ones ("grape", "raccoon") are blocked only on their own. Anything that slips through can be pulled from the leaderboards without deleting the player:
  ```sql
  update public.profiles set hidden = true where lower(username) = lower('BadName');
  ```
- Tests run the real migrations on [PGlite](https://pglite.dev) (Postgres in WebAssembly), so CI checks the SQL, the access rules and the whole request flow without Docker.

## Development

```bash
npm install
npm run dev               # start the app
npm test                  # engine, database and Edge Function tests
npm run test:coverage     # with coverage
npm run lint && npm run typecheck && npm run build
```

Backend (needs the [Supabase CLI](https://supabase.com/docs/guides/cli), installed as a dev dependency):

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npm run db:push           # apply migrations
npm run functions:deploy  # deploy the game function
```

## License

[MIT](LICENSE)
