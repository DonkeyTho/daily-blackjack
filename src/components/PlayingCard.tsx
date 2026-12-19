import type { Card } from '@engine';

const SUIT_SYMBOL = { S: '♠', H: '♥', D: '♦', C: '♣' } as const;
const SUIT_NAME = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' } as const;
const RANK_NAME: Record<string, string> = { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' };

/** A single card. `null` draws a face-down card (the dealer's hole card). */
export function PlayingCard({ card }: { card: Card | null }) {
  if (!card) return <div className="card card-back" aria-label="Face-down card" />;
  const red = card.suit === 'H' || card.suit === 'D';
  const label = `${RANK_NAME[card.rank] ?? card.rank} of ${SUIT_NAME[card.suit]}`;
  return (
    <div className={`card ${red ? 'card-red' : ''}`} aria-label={label}>
      <span className="card-corner">
        {card.rank}
        <br />
        {SUIT_SYMBOL[card.suit]}
      </span>
      <span className="card-pip">{SUIT_SYMBOL[card.suit]}</span>
    </div>
  );
}
