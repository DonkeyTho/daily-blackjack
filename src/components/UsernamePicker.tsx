import { useState, type FormEvent } from 'react';
import type { GameController } from '../hooks/useGame.ts';

const FORMAT = /^[A-Za-z0-9_]{3,20}$/;

export function UsernamePicker({ game }: { game: GameController }) {
  const [name, setName] = useState('');
  const trimmed = name.trim();
  const valid = FORMAT.test(trimmed);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (valid) await game.send({ action: 'set-username', username: trimmed });
  }

  return (
    <section className="panel intro">
      <h2>Pick your table name</h2>
      <p className="lead">This is how you'll show up on the leaderboards.</p>
      <form className="username-form" onSubmit={submit}>
        <input
          className="input"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            game.clearError();
          }}
          placeholder="e.g. Lucky_Ace"
          maxLength={20}
          autoFocus
          aria-label="Username"
        />
        <button className="btn btn-primary" type="submit" disabled={!valid || game.busy}>
          {game.busy ? 'Saving…' : 'Take a seat'}
        </button>
      </form>
      <p className="hint">3–20 letters, numbers or underscores.</p>
      {game.error && <p className="error">{game.error}</p>}
    </section>
  );
}
