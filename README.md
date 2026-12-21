# Daily Blackjack

[![CI](https://github.com/DonkeyTho/daily-blackjack/actions/workflows/ci.yml/badge.svg)](https://github.com/DonkeyTho/daily-blackjack/actions/workflows/ci.yml)
[![Deploy](https://github.com/DonkeyTho/daily-blackjack/actions/workflows/deploy.yml/badge.svg)](https://github.com/DonkeyTho/daily-blackjack/actions/workflows/deploy.yml)

A free daily blackjack game with global leaderboards. Everyone gets 100 credits a day. Play them, bank what you win, and climb the board.

**▶ Play: [donkeytho.github.io/daily-blackjack](https://donkeytho.github.io/daily-blackjack/)** (sign in with GitHub, no ads, no payments)

![A player blackjack at the table, with Lucky Byte the dealer reacting](docs/table.png)

## Highlights

- **The server runs the game.** The browser sends moves (`deal`, `hit`, `stand`, …) and draws the state it gets back. It never sees the shoe or the dealer's hole card, so nothing in DevTools can peek at the next card or fake a score.
- **Atomic, race-proof saves.** Every save is a single Postgres function call that checks the round version, the wallet balances and the shoe position it expects to replace. A double-click, a second tab or a slow retry gets a 409 instead of a double payout or a replayed card.
- **Locked-down database.** Row-level security on every table. Only the service role (used by the Edge Function) can run the game functions; signed-in and anonymous browser roles can only read the leaderboard views and a few public profile columns. New tables start unreadable by default.
- **A pure, tested rules engine.** One dependency-free TypeScript module is shared by the Edge Function, the app and the tests. 174 tests, including database tests that run the real migrations on [PGlite](https://pglite.dev) (Postgres in WebAssembly) in CI, with no Docker.
- **Costs nothing to run.** GitHub Pages for the site, the Supabase free tier for auth, database and the Edge Function, and a daily GitHub Action that keeps the free database from pausing.

## Playing

- **100 daily credits** arrive at midnight New York time (it follows daylight saving). Unused daily credits expire; they don't stack.
- **Your bank is your score.** Everything a hand pays back (wins, pushes, surrenders, insurance) goes to the bank.
- **Bet daily credits, banked credits or both.** Bets use daily credits first. There's no table maximum: go all in if you dare.
- **Two leaderboards:** *All-Time Greats* ranks the highest bank anyone has ever reached; *Current Leaders* ranks the biggest banks right now.

### Table rules

| Rule | Setting |
|---|---|
| Shoe | 3 decks, reshuffled after 75% is dealt |
| Dealer | Stands on soft 17; peeks for blackjack with an ace or ten showing |
| Blackjack | Pays 3:2, rounded down to whole credits |
| Insurance | Offered only on a dealer ace, pays 2:1; even money on a player blackjack |
| Double down | Any first two cards, including after a split |
| Split | Up to 4 hands; split aces get one card each and can't be re-split |
| Surrender | Late surrender, returns half the bet |

### Look and feel

A cyberpunk terminal theme: acid yellow, cyan, magenta and green neon on near-black, set in Audiowide, Chakra Petch and Share Tech Mono.

The dealer is **Lucky Byte**, a calico lucky cat with a cyber eye who reacts to every hand: shocked at your blackjack, smug when you bust, annoyed when you win, and asleep when you're out of chips. Winning hands glow and losing hands grey out. Sound effects are synthesized with Web Audio (no audio files) and there's a mute toggle that remembers your choice. If the free database is asleep, a banner says so and keeps checking.

<p>
  <img src="docs/split.png" alt="A split hand: the doubled hand wins and glows, the other loses and greys out" width="49%">
  <img src="docs/sign-in.png" alt="The sign-in screen" width="49%">
</p>

## Architecture

```
 Browser (React on GitHub Pages)
   │
   │  POST { action: deal | act | set-username | state }  + Supabase Auth token
   ▼
 Edge Function `game` (Deno)
   │  1. verifies the token
   │  2. loads the round and shoe, runs the engine
   │  3. saves with start_round / advance_round  ──▶  Postgres (service role only)
   │                                                  checks version + wallet + shoe
   │                                                  position, all in one transaction
   ▼
 public view of the round (shoe and hole card stripped)  ──▶  Browser

 Browser ── read-only ──▶ leaderboard views (anon + signed-in roles)
```

| Layer | Tech |
|---|---|
| Frontend | React 19, TypeScript, Vite; hash routing (`#/leaderboards`) so GitHub Pages needs no rewrites |
| Auth | Supabase Auth with GitHub sign-in |
| Backend | Supabase Edge Function (Deno) + Postgres with row-level security |
| Tests / CI | Vitest, PGlite, ESLint, `tsc`; GitHub Actions runs lint, typecheck, tests and build on every PR and deploys to Pages on every merge to `main` |

### The engine (`supabase/functions/_shared/engine`)

Pure TypeScript with no dependencies, so the same code runs in the browser, in Node tests and in Deno.

- `startRound()` and `applyAction()` are pure: they return a new state and never change their input, so a round can be stored as JSON and replayed.
- `legalActions()` is the single source of truth for what a player may do; anything else throws a `RuleError`.
- `toPublicView()` strips the shoe and hole card before anything leaves the server.
- Table rules live in one config object (`DEFAULT_RULES` in `rules.ts`).
- Shuffling is Fisher–Yates driven by `crypto.getRandomValues` with rejection sampling, so there's no modulo bias.

### The database (`supabase/migrations`)

- **All writes go through the `game` function**, which calls `start_round` and `advance_round` with the service role. Each runs in one transaction.
- **Compare-and-swap everywhere.** A save names the bank and daily balance it expects to replace, the round version it expects to advance, and (on a new deal) the shoe position it read. If anything moved in between, the save is rejected.
- **Peaks are tracked in the same update as the bank**, so All-Time Greats can't miss one.
- **No cron job for daily credits.** A player's row for the day (New York date) is created on their first deal.
- **Usernames are filtered** in `username.ts`: slurs and profanity are caught through spacing, repeated letters and look-alike digits, while short words that hide inside innocent ones ("grape") are only blocked on their own. A generated column makes look-alike names collide, so `D0nk` and `d0n_k` can't sit next to `Donk` on the board. Anything that slips through can be hidden without deleting the player:
  ```sql
  update public.profiles set hidden = true where lower(username) = lower('BadName');
  ```

## Testing

```bash
npm test                  # all 174 tests
npm run test:coverage     # with coverage
```

- **Engine:** stacked shoes for exact scenarios (peeks, insurance, even money, splits, doubles after splits, surrender, 3:2 rounding), plus a randomized test that plays 2,000 full rounds of random legal moves and checks that credits are never created or destroyed.
- **Database:** the real migrations run on PGlite, so the tests cover the SQL itself: access rules for each role, compare-and-swap conflicts, daily resets and leaderboard views.
- **Edge Function:** `handler.ts` is independent of Deno and Supabase, so the tests drive the full request flow (sign-up, username rules, deal, act, conflicts) against the same in-memory database.
- **App:** UI logic such as dealer reactions, chip stacks and server-status checks.

## Running it locally

You need Node 24 (what CI uses) and a Supabase project (the free tier is enough).

```bash
npm install
cp .env.example .env.local   # then fill in your project URL and anon key
npm run dev                   # http://localhost:5173/daily-blackjack/
```

`.env.local` is git-ignored. It only ever holds the public anon key; never put the service role key in it.

Check everything the way CI does:

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

To try the table with no sign-in or server, open `http://localhost:5173/daily-blackjack/design/table-preview.html`. It plays the real table on the local engine. Add `?cards=AS,9H,KD,7C` to stack the deal (player, dealer up card, player, dealer hole card, then draws).

### Backend

The [Supabase CLI](https://supabase.com/docs/guides/cli) is installed as a dev dependency.

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npm run db:push           # apply the migrations
npm run functions:deploy  # deploy the game function
```

Then turn on the GitHub provider in Supabase Auth. To deploy the site, set the `SUPABASE_URL` and `SUPABASE_ANON_KEY` repository variables (both public values) and set Pages to deploy from GitHub Actions.

## Project layout

```
src/                              React app (imports the engine as @engine)
  components/                     table, chips, cards, Lucky Byte, leaderboards, banners
  hooks/                          game state, session, routing, sounds, reset countdown
  lib/                            API client, Supabase client, sound synthesis, UI logic
supabase/
  functions/_shared/engine/       blackjack rules engine (shared by server, app and tests)
  functions/game/
    handler.ts                    request handling, independent of Deno and Supabase
    index.ts                      HTTP, CORS and auth wrapper (Deno)
    username.ts                   username rules and filter
  migrations/                     schema, access rules, game functions, leaderboards
  tests/                          database and handler tests on PGlite
design/                           dev-only previews (table preview, cat and favicon sketches)
.github/workflows/                CI, deploy to Pages, daily keep-alive ping
```

## License

[MIT](LICENSE)
