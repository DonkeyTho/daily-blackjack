import { useSyncExternalStore } from 'react';
import { isMuted, play, setMuted, subscribeMuted } from '../lib/sound.ts';

/** Sound on/off, remembered between visits. */
export function MuteButton() {
  const muted = useSyncExternalStore(subscribeMuted, isMuted);

  function toggle() {
    setMuted(!muted);
    // A chip clack confirms sound is back on.
    if (muted) play('chip');
  }

  return (
    <button
      className={`btn btn-quiet mute ${muted ? 'is-muted' : ''}`}
      onClick={toggle}
      // A toggle: the name stays the same and aria-pressed says whether it's on.
      aria-pressed={!muted}
      aria-label="Sound"
      title={muted ? 'Sound off' : 'Sound on'}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
        {muted ? (
          <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        ) : (
          <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
        )}
      </svg>
      <span className="hide-sm">{muted ? 'Sound off' : 'Sound on'}</span>
    </button>
  );
}
