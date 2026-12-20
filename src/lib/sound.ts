// Sound effects, synthesized with Web Audio: no files to download or license, and they suit the
// synth look. Nothing plays until the player has interacted with the page (browser autoplay rules),
// and the mute choice is remembered.

export type SoundName = 'deal' | 'chip' | 'win' | 'blackjack' | 'lose' | 'push' | 'meow';

const MUTE_KEY = 'daily-blackjack:muted';
const VOLUME = 0.32;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;

let muted = readMuted();
const listeners = new Set<() => void>();

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    // Private mode: the choice lasts for this visit.
  }
  listeners.forEach((l) => l());
}

/** For useSyncExternalStore. */
export function subscribeMuted(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = VOLUME;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Call from a user gesture so later sounds (after a server reply) are allowed to play. */
export function unlockAudio() {
  if (!muted) audio();
}

/** An envelope: silent → peak quickly → fade out. */
function envelope(ac: AudioContext, start: number, peak: number, attack: number, release: number): GainNode {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + attack + release);
  g.connect(master!);
  return g;
}

function tone(ac: AudioContext, type: OscillatorType, freq: number, start: number, length: number, peak = 0.6, glideTo?: number) {
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + length);
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 2600;
  osc.connect(filter).connect(envelope(ac, start, peak, 0.008, length));
  osc.start(start);
  osc.stop(start + length + 0.05);
}

const RECIPES: Record<SoundName, (ac: AudioContext, t: number) => void> = {
  // A card sliding across the felt: airy noise that swells and fades, with no hard attack
  // (a sharp attack is what makes it sound like a drum).
  deal(ac, t) {
    const length = 0.26;
    const src = ac.createBufferSource();
    src.buffer = noise;
    const high = ac.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 1200;
    const band = ac.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 0.7;
    band.frequency.setValueAtTime(2200, t);
    band.frequency.exponentialRampToValueAtTime(6000, t + length * 0.45);
    band.frequency.exponentialRampToValueAtTime(3200, t + length);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.55, t + length * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    g.connect(master!);
    src.connect(high).connect(band).connect(g);
    src.start(t);
    src.stop(t + length + 0.02);
  },
  // Two clay chips clacking together.
  chip(ac, t) {
    tone(ac, 'triangle', 2900, t, 0.035, 0.5);
    tone(ac, 'triangle', 3700, t + 0.028, 0.045, 0.35);
  },
  // A rising synth arpeggio: C E G.
  win(ac, t) {
    [523.25, 659.25, 783.99].forEach((f, i) => tone(ac, 'sawtooth', f, t + i * 0.085, 0.16, 0.32));
  },
  // A longer arpeggio up to the octave, with a sparkle on top.
  blackjack(ac, t) {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(ac, 'sawtooth', f, t + i * 0.08, 0.2, 0.3));
    tone(ac, 'sine', 2093, t + 0.32, 0.5, 0.25);
  },
  // A downward glide.
  lose(ac, t) {
    tone(ac, 'sawtooth', 330, t, 0.42, 0.35, 110);
  },
  // Two flat blips: nothing gained, nothing lost.
  push(ac, t) {
    tone(ac, 'square', 440, t, 0.07, 0.18);
    tone(ac, 'square', 440, t + 0.12, 0.07, 0.18);
  },
  // The dealer, impressed despite himself.
  meow(ac, t) {
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.12);
    osc.frequency.exponentialRampToValueAtTime(560, t + 0.42);
    const formant = ac.createBiquadFilter();
    formant.type = 'bandpass';
    formant.Q.value = 4;
    formant.frequency.setValueAtTime(900, t);
    formant.frequency.linearRampToValueAtTime(1800, t + 0.15);
    formant.frequency.linearRampToValueAtTime(1000, t + 0.42);
    osc.connect(formant).connect(envelope(ac, t, 0.9, 0.05, 0.4));
    osc.start(t);
    osc.stop(t + 0.5);
  },
};

/** Plays a sound now, or `delay` seconds from now. Does nothing when muted. */
export function play(name: SoundName, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac || !master) return;
  RECIPES[name](ac, ac.currentTime + delay);
}
