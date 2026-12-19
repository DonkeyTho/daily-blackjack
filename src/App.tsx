import { DEFAULT_RULES } from './engine/index.ts';

// Placeholder screen until the table UI is built (Milestone 4).
export default function App() {
  return (
    <main className="placeholder">
      <h1>Daily Blackjack</h1>
      <p>
        {DEFAULT_RULES.decks}-deck shoe · dealer stands on soft 17 · blackjack pays 3:2
      </p>
      <p className="muted">Table coming soon.</p>
    </main>
  );
}
