// Builds the link-preview (Open Graph) options: node design/link-preview/build.mjs
// Each option is a standalone 1200x630 SVG. The cat is Lucky Byte from src/components/CatDealer.tsx
// (same shapes, colors and 160x170 coordinate space), with a new goofy face per option.
// The chips copy src/components/Chips.tsx / .chip-btn in src/index.css and the colors in src/lib/chips.ts.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('.', import.meta.url));
const W = 1200;
const H = 630;
const INK = '#2b2233';
const C = {
  bg: '#07090b',
  panel: '#0c1114',
  yellow: '#f6ff3b',
  cyan: '#00f0ff',
  magenta: '#ff1f6b',
  green: '#3bff8f',
  violet: '#b26bff',
  orange: '#ff8a3d',
  white: '#ffffff',
  ink: '#e6f1f0',
  muted: '#8a9a9e',
};
// Denominations from src/lib/chips.ts.
const CHIPS = [
  { v: '1', c: C.cyan },
  { v: '5', c: C.magenta },
  { v: '25', c: C.green },
  { v: '100', c: C.yellow },
  { v: '500', c: C.violet },
  { v: '1K', c: C.orange },
  { v: '10K', c: C.white },
];
const chipOf = (v) => CHIPS.find((k) => k.v === v);

const FONT_LOGO = "Audiowide, 'Arial Black', 'Segoe UI', sans-serif";
const FONT_UI = "'Chakra Petch', 'Segoe UI', Arial, sans-serif";
const FONT_NUM = "'Share Tech Mono', Consolas, 'Courier New', monospace";

// Seeded random, so every build gives the same picture.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n) => Math.round(n * 100) / 100;

/* ------------------------------------------------------------------ shared defs */

function defs() {
  return `
  <style>@import url('https://fonts.googleapis.com/css2?family=Audiowide&amp;family=Chakra+Petch:wght@600;700&amp;family=Share+Tech+Mono&amp;display=swap');</style>
  <defs>
    <radialGradient id="fur" cx="45%" cy="38%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.65" stop-color="#f1ecf4"/><stop offset="1" stop-color="#d6cce0"/></radialGradient>
    <linearGradient id="orange" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7b45e"/><stop offset="1" stop-color="#df7d2c"/></linearGradient>
    <linearGradient id="black" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3242"/><stop offset="1" stop-color="#1c1722"/></linearGradient>
    <linearGradient id="pink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb7cc"/><stop offset="1" stop-color="#f48aa8"/></linearGradient>
    <radialGradient id="iris" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#fffbc2"/><stop offset="0.55" stop-color="#f6ff3b"/><stop offset="1" stop-color="#bfc800"/></radialGradient>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c8899"/><stop offset="0.5" stop-color="#4a5566"/><stop offset="1" stop-color="#2a3240"/></linearGradient>
    <radialGradient id="gold" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff1a8"/><stop offset="0.5" stop-color="#ffd23d"/><stop offset="1" stop-color="#c08a00"/></radialGradient>
    <linearGradient id="collar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a92"/><stop offset="1" stop-color="#c40f4e"/></linearGradient>
    <radialGradient id="blush"><stop offset="0" stop-color="#ff1f6b" stop-opacity="0.75"/><stop offset="1" stop-color="#ff1f6b" stop-opacity="0"/></radialGradient>
    <clipPath id="headclip"><path d="${HEAD}"/></clipPath>
    <clipPath id="bodyclip"><path d="${BODY}"/></clipPath>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="glowbig" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="glowsm" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000" flood-opacity="0.75"/></filter>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0 H0 V40" fill="none" stroke="#00f0ff" stroke-opacity="0.07" stroke-width="1"/></pattern>
    <pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="2" fill="#000" fill-opacity="0.12"/></pattern>
    <radialGradient id="vignette" cx="50%" cy="50%" r="75%"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.75"/></radialGradient>
    ${CHIPS.map((k, i) => `<linearGradient id="streak${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${k.c}" stop-opacity="0"/><stop offset="1" stop-color="${k.c}" stop-opacity="0.55"/></linearGradient>`).join('')}
  </defs>`;
}

function background({ glows = [] } = {}) {
  return `
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  ${glows.map((g) => `<circle cx="${g.x}" cy="${g.y}" r="${g.r}" fill="${g.c}" opacity="${g.o ?? 0.16}" filter="url(#bgblur)"/>`).join('')}
  <rect width="${W}" height="${H}" fill="url(#grid)"/>`;
}

function overlay() {
  // scanlines, vignette and a terminal frame with cut corners
  const m = 16;
  const cut = 22;
  return `
  <rect width="${W}" height="${H}" fill="url(#scan)"/>
  <rect width="${W}" height="${H}" fill="url(#vignette)"/>
  <path d="M${m + cut} ${m} H${W - m} V${H - m - cut} L${W - m - cut} ${H - m} H${m} V${m + cut} Z" fill="none" stroke="${C.cyan}" stroke-opacity="0.35" stroke-width="2"/>`;
}

// A soft blur used for background light blobs (added to defs by each scene).
const BG_BLUR = `<filter id="bgblur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="70"/></filter>`;

/* ------------------------------------------------------------------ text */

// Measured Audiowide advance width per em for the two words (measured in the browser with the real font).
const WORD_EM = { Daily: 2.741, Blackjack: 5.295 };

function word(text, x, y, size, color, anchor = 'start') {
  const len = f(WORD_EM[text] * size);
  return `<text x="${x}" y="${y}" font-family="${FONT_LOGO}" font-size="${size}" fill="${color}" text-anchor="${anchor}" textLength="${len}" lengthAdjust="spacingAndGlyphs" filter="url(#glow)">${text}</text>`;
}

/** "Daily" in yellow over "Blackjack" in cyan, like the site header. */
function wordmarkStack(x, y, size, anchor = 'start') {
  return `<g>${word('Daily', x, y, size, C.yellow, anchor)}${word('Blackjack', x, y + size * 1.02, size, C.cyan, anchor)}</g>`;
}

/** One line: "Daily" yellow, "Blackjack" cyan. x is the centre when anchor is middle. */
function wordmarkLine(x, y, size, anchor = 'middle') {
  const dailyW = WORD_EM.Daily * size;
  const gap = 0.3 * size;
  const total = dailyW + gap + WORD_EM.Blackjack * size;
  const left = anchor === 'middle' ? x - total / 2 : x;
  return `<g>${word('Daily', f(left), y, size, C.yellow)}${word('Blackjack', f(left + dailyW + gap), y, size, C.cyan)}</g>`;
}

function tagline(text, x, y, size, { anchor = 'start', color = C.ink, weight = 700, spacing = 0.06 } = {}) {
  return `<text x="${x}" y="${y}" font-family="${FONT_UI}" font-weight="${weight}" font-size="${size}" fill="${color}" text-anchor="${anchor}" letter-spacing="${f(size * spacing)}">${text}</text>`;
}

function mono(text, x, y, size, color = C.muted, anchor = 'start', opacity = 1) {
  return `<text x="${x}" y="${y}" font-family="${FONT_NUM}" font-size="${size}" fill="${color}" text-anchor="${anchor}" opacity="${opacity}">${text}</text>`;
}

/** The "100" in a highlighted pill, then the rest of the line. Returns svg; widths are estimated. */
function freeChipsLine(x, y, size, anchor = 'start') {
  // "100 FREE CHIPS" with the number boxed in yellow, then "EVERY DAY" in cyan
  const numW = size * 1.95;
  const restText = 'FREE CHIPS EVERY DAY';
  const restW = size * (11.19 + restText.length * 0.06); // measured Chakra Petch 700 width + letter-spacing
  const total = numW + size * 0.45 + restW;
  const left = anchor === 'middle' ? x - total / 2 : x;
  return `<g>
    <path d="M${f(left)} ${f(y - size * 0.86)} h${f(numW)} l${f(size * 0.28)} ${f(size * 0.28)} v${f(size * 0.82)} h${f(-numW)} l${f(-size * 0.28)} ${f(-size * 0.28)} Z" fill="${C.yellow}" filter="url(#glowsm)"/>
    <text x="${f(left + numW / 2 + size * 0.14)}" y="${f(y)}" font-family="${FONT_NUM}" font-size="${f(size * 1.05)}" fill="${C.bg}" text-anchor="middle">100</text>
    <text x="${f(left + numW + size * 0.62)}" y="${f(y)}" font-family="${FONT_UI}" font-weight="700" font-size="${size}" fill="${C.ink}" letter-spacing="${f(size * 0.06)}">FREE CHIPS <tspan fill="${C.cyan}">EVERY DAY</tspan></text>
  </g>`;
}

/* ------------------------------------------------------------------ chips */

/** A chip seen from straight above, centred on 0,0 (the .chip-btn look). */
function chipTop(r, color, label) {
  const ringR = r * 0.89;
  const circ = 2 * Math.PI * ringR;
  const seg = circ / 12;
  const inner = r * 0.74;
  return `<circle r="${f(r)}" fill="#0c1114"/>
    <circle r="${f(ringR)}" fill="none" stroke="${color}" stroke-width="${f(r * 0.22)}" stroke-dasharray="${f(seg * 0.36)} ${f(seg * 0.64)}"/>
    <circle r="${f(r)}" fill="none" stroke="${color}" stroke-width="${f(Math.max(1, r * 0.035))}" opacity="0.7"/>
    <circle r="${f(inner)}" fill="#0c1114" stroke="${color}" stroke-width="${f(Math.max(0.8, r * 0.035))}" stroke-dasharray="${f(r * 0.1)} ${f(r * 0.08)}"/>
    ${label ? `<text y="${f(r * 0.24)}" font-family="${FONT_NUM}" font-size="${f(r * (label.length > 2 ? 0.58 : 0.72))}" fill="${color}" text-anchor="middle">${label}</text>` : ''}`;
}

/**
 * A chip in 3D: tilt is how open the face is (1 = seen from above, 0 = edge on).
 * The edge has the dashed spots of .chip-spots. rot rotates the whole chip.
 */
function chip({ x, y, r, tilt = 0.6, rot = 0, v = '25', glow = true, streak = 0, opacity = 1 }) {
  const k = chipOf(v);
  const color = k.c;
  const ry = r * tilt;
  const e = r * 0.24 * Math.sqrt(1 - tilt * tilt) + r * 0.04;
  const i = CHIPS.indexOf(k);
  const streakSvg = streak
    ? // a soft motion trail as wide as the chip, tapering upward, plus two short speed lines
      `<g opacity="${f(opacity * 0.7)}">
       <path d="M${f(x - r * 0.85)} ${f(y)} L${f(x + r * 0.85)} ${f(y)} L${f(x + r * 0.15)} ${f(y - streak)} L${f(x - r * 0.15)} ${f(y - streak)} Z" fill="url(#streak${i})" opacity="0.45"/>
       <rect x="${f(x - r * 1.05)}" y="${f(y - r - streak * 0.45)}" width="${f(Math.max(1.5, r * 0.07))}" height="${f(streak * 0.45)}" fill="url(#streak${i})"/>
       <rect x="${f(x + r * 0.98)}" y="${f(y - r * 0.6 - streak * 0.3)}" width="${f(Math.max(1.5, r * 0.07))}" height="${f(streak * 0.3)}" fill="url(#streak${i})"/></g>`
    : '';
  return `${streakSvg}<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})" opacity="${opacity}"${glow ? ' filter="url(#glowsm)"' : ''}>
    <path d="M${f(-r)} 0 v${f(e)} A${f(r)} ${f(ry)} 0 0 0 ${f(r)} ${f(e)} v${f(-e)} A${f(r)} ${f(ry)} 0 0 1 ${f(-r)} 0 Z" fill="#0a0f12" stroke="${color}" stroke-width="${f(Math.max(1, r * 0.04))}"/>
    <path d="M${f(-r)} ${f(e / 2)} A${f(r)} ${f(ry)} 0 0 0 ${f(r)} ${f(e / 2)}" fill="none" stroke="${color}" stroke-width="${f(e * 0.6)}" stroke-dasharray="${f(r * 0.18)} ${f(r * 0.22)}" opacity="0.85"/>
    <g transform="scale(1 ${f(tilt)})">${chipTop(r, color, tilt > 0.3 ? v : '')}</g>
  </g>`;
}

/** A stack of chips seen slightly from above, bottom chip first. */
function stack({ x, y, r, n, v, tilt = 0.4 }) {
  let s = '';
  const e = r * 0.3;
  for (let j = 0; j < n; j++) s += chip({ x, y: y - j * e, r, tilt, v, glow: j === n - 1 });
  return s;
}

/** Random falling chips inside a box, avoiding the given rectangles. */
function rain(seed, count, box, { avoid = [], rMin = 16, rMax = 38, streak = true, values } = {}) {
  const rand = rng(seed);
  const out = [];
  let tries = 0;
  while (out.length < count && tries < 4000) {
    tries++;
    const r = rMin + (rMax - rMin) * rand() ** 1.6;
    const x = box.x + rand() * box.w;
    const y = box.y + rand() * box.h;
    if (avoid.some((a) => x + r > a.x && x - r < a.x + a.w && y + r > a.y && y - r < a.y + a.h)) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < (o.r + r) * 1.15)) continue;
    const pool = values ?? CHIPS.map((k) => k.v);
    out.push({
      x,
      y,
      r,
      tilt: 0.18 + rand() * 0.75,
      rot: -40 + rand() * 80,
      v: pool[Math.floor(rand() * pool.length)],
      streak: streak ? r * (1.6 + rand() * 2.2) : 0,
      opacity: 0.55 + 0.45 * ((r - rMin) / (rMax - rMin || 1)),
    });
  }
  // small (far) chips first so big ones draw on top
  return out.sort((a, b) => a.r - b.r).map(chip).join('\n');
}

/* ------------------------------------------------------------------ the cat */

const HEAD =
  'M28 78 C24 60 26 44 30 28 C31 20 36 18 42 24 C48 30 54 36 60 40 C72 36 88 36 100 40 ' +
  'C106 36 112 30 118 24 C124 18 129 20 130 28 C134 44 136 60 132 78 C138 84 136 92 130 94 ' +
  'C132 100 126 106 120 106 C108 116 92 120 80 120 C68 120 52 116 40 106 C34 106 28 100 30 94 ' +
  'C24 92 22 84 28 78 Z';
const BODY = 'M36 166 C30 140 40 118 60 112 L100 112 C120 118 130 140 124 166 C106 171 54 171 36 166 Z';
const PAW =
  'M104 134 C112 120 117 102 120 90 C121 81 130 76 137 80 C145 84 146 95 140 101 C134 106 130 114 125 131 C121 141 113 147 106 145 Z';

function wavePaw() {
  return `<path d="${PAW}" fill="url(#fur)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <ellipse cx="133" cy="92" rx="4.6" ry="3.8" fill="url(#pink)"/>
    <circle cx="127.6" cy="85.4" r="1.9" fill="url(#pink)"/><circle cx="132.6" cy="83" r="1.9" fill="url(#pink)"/><circle cx="137.8" cy="85.6" r="1.9" fill="url(#pink)"/>`;
}

function coinPaw() {
  return `<ellipse cx="58" cy="148" rx="17" ry="12" fill="url(#gold)" stroke="#8a6400" stroke-width="1.6"/>
    <ellipse cx="58" cy="148" rx="12.5" ry="8.4" fill="none" stroke="#a87a00" stroke-width="1"/>
    <text x="58" y="152.5" text-anchor="middle" font-family="${FONT_LOGO}" font-size="12" fill="#6e4f00">21</text>
    <path d="M52 140.5 C54 139.5 57 139.5 59 140.5" stroke="#fff6c8" stroke-width="1.4" stroke-linecap="round" opacity="0.8"/>
    <path d="M38 158 C38 150 48 147 55 151 C60 155 58 163 50 165 C43 166 38 162 38 158 Z" fill="url(#fur)" stroke="${INK}" stroke-width="1.8"/>
    <path d="M45 151.5 C45.5 154 45.5 156 45 158 M51 151 C51.5 153.5 51.5 155.5 51 157.5" stroke="${INK}" stroke-width="1" opacity="0.5" fill="none"/>`;
}

/** The cyber implant housing, without the lens. */
function cyberHousing() {
  return `<path d="M86 62 C92 57 112 57 118 63 C121 71 121 80 116 86 C108 91 94 91 88 86 C84 80 83 68 86 62 Z" fill="url(#metal)" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M89 66 L93 63.5 M113 63 L117 67 M88 82 L91 85" stroke="#1a2029" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="90.5" cy="74" r="1" fill="#a9b4c3"/><circle cx="114" cy="78" r="1" fill="#a9b4c3"/>
    <path d="M118 68 C124 64 126 56 124 50" stroke="#3a4452" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
}
const LED = `<circle cx="115.5" cy="84.5" r="1.6" fill="${C.magenta}" filter="url(#glowsm)"/>`;

/**
 * Lucky Byte in his 160x170 space. face = { cheeks, eyes, mouth, extras, whiskers } svg strings.
 * paws: 'wave' (waving paw + coin, like the site), 'up' (both paws in the air), 'none'.
 */
function cat({ face, paws = 'wave' }) {
  const whiskers =
    face.whiskers ??
    `<g stroke="#8f849c" stroke-width="1.2" fill="none" stroke-linecap="round"><path d="M56 92 C44 88 34 88 22 90"/><path d="M56 96 C44 96 35 98 24 103"/><path d="M104 92 C116 88 126 88 138 90"/><path d="M104 96 C116 96 125 98 136 103"/></g>`;
  return `<g>
    <path d="${BODY}" fill="url(#fur)" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <g clip-path="url(#bodyclip)">
      <path d="M30 150 C40 138 56 144 56 158 C56 170 40 174 30 168 Z" fill="url(#orange)"/>
      <path d="M112 136 C120 130 132 136 130 150 C126 156 116 152 112 136 Z" fill="url(#black)"/>
    </g>
    <path d="M66 130 C69 136 72 133 74 139 C76 134 79 136 80 141 C81 136 84 134 86 139 C88 133 91 136 94 130" stroke="${INK}" stroke-width="1.3" fill="none" stroke-linecap="round" opacity="0.55"/>
    ${paws === 'wave' ? coinPaw() : ''}
    <path d="M50 114 C66 122 94 122 110 114 L110 120 C94 129 66 129 50 120 Z" fill="url(#collar)" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="80" cy="130" r="7" fill="url(#gold)" stroke="#8a6400" stroke-width="1.4"/>
    <path d="M75.5 131.5 H84.5 M80 131.5 V136" stroke="#7a5a00" stroke-width="1.3" stroke-linecap="round"/>
    <ellipse cx="77.5" cy="127" rx="2" ry="1.3" fill="#fff" opacity="0.85"/>
    <path d="${HEAD}" fill="url(#fur)"/>
    <g clip-path="url(#headclip)">
      <path d="M18 18 C40 12 64 28 62 46 C58 60 42 62 30 72 C20 60 14 34 18 18 Z" fill="url(#orange)"/>
      <path d="M96 36 C104 20 128 8 142 24 C144 46 140 64 128 68 C118 58 106 48 96 36 Z" fill="url(#black)"/>
      <path d="M74 46 C77 42 84 42 86 47 C84 51 77 51 74 46 Z" fill="url(#orange)" opacity="0.9"/>
      <ellipse cx="80" cy="104" rx="30" ry="14" fill="#ffffff" opacity="0.55"/>
    </g>
    <path d="${HEAD}" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M36 32 C38 27 42 27 46 31 C50 35 53 38 55 42 C47 44 40 50 36 57 C34 48 34 39 36 32 Z" fill="url(#pink)" opacity="0.95"/>
    <path d="M124 32 C122 27 118 27 114 31 C110 35 107 38 105 42 C113 44 120 50 124 57 C126 48 126 39 124 32 Z" fill="url(#pink)" opacity="0.9"/>
    <path d="M39 40 C41 44 42 47 42 51 M121 40 C119 44 118 47 118 51" stroke="#fff" stroke-width="1.2" opacity="0.7" fill="none" stroke-linecap="round"/>
    <path d="M73 39 C74 34 76 34 77 39 M79 38 C80 32 82 32 83 38" stroke="${INK}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path d="M27 86 L21 87 M28 92 L23 95 M133 86 L139 87 M132 92 L137 95" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>
    ${face.cheeks ?? `<ellipse cx="44" cy="94" rx="10" ry="6" fill="url(#blush)"/><ellipse cx="116" cy="94" rx="10" ry="6" fill="url(#blush)"/>`}
    ${face.eyes}
    <path d="M76 88 C76 85 84 85 84 88 C84 90 81 92 80 93 C79 92 76 90 76 88 Z" fill="#e8789c" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
    <ellipse cx="78.5" cy="87.3" rx="1.6" ry="0.9" fill="#fff" opacity="0.8"/>
    ${face.mouth}
    ${whiskers}
    ${paws === 'wave' ? `${wavePaw()}<path d="M148 74 C152 78 152 84 149 88 M153 68 C159 74 159 86 154 92" stroke="${C.cyan}" stroke-width="1.6" fill="none" stroke-linecap="round" filter="url(#glowsm)"/>` : ''}
    ${paws === 'up' ? `${wavePaw()}<g transform="translate(160 0) scale(-1 1)">${wavePaw()}</g>
      <path d="M148 74 C152 78 152 84 149 88 M153 68 C159 74 159 86 154 92 M12 74 C8 78 8 84 11 88 M7 68 C1 74 1 86 6 92" stroke="${C.yellow}" stroke-width="1.8" fill="none" stroke-linecap="round" filter="url(#glowsm)"/>` : ''}
    ${face.extras ?? ''}
  </g>`;
}

const star = (x, y, r, color, rot = 0) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${f(x + rr * Math.cos(a))},${f(y + rr * Math.sin(a))}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${color}" transform="rotate(${rot} ${x} ${y})" filter="url(#glowsm)"/>`;
};

/* ---- the five faces ---- */

// A: bonked. Giant eye with a pinprick pupil rolled up, cyber lens drifted to the corner, tongue hanging out the side.
const FACE_BONKED = {
  eyes: `
    <circle cx="60" cy="73" r="12.5" fill="url(#iris)" stroke="${INK}" stroke-width="1.8" filter="url(#glowsm)"/>
    <circle cx="55.5" cy="67.5" r="2.4" fill="#1a1410"/>
    <circle cx="64" cy="77" r="1.7" fill="#fff"/>
    <path d="M46 56 C52 50 62 51 69 55" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    ${cyberHousing()}
    <circle cx="102" cy="74" r="9.5" fill="#061a1f" stroke="${C.cyan}" stroke-width="2" filter="url(#glowsm)"/>
    <circle cx="106.5" cy="79" r="3.2" fill="${C.cyan}" filter="url(#glowsm)"/>
    <circle cx="106.5" cy="79" r="1.1" fill="#e9feff"/>
    <path d="M95 68 L99 71 M97 66 L98 69" stroke="${C.cyan}" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>
    ${LED}`,
  mouth: `
    <path d="M80 93 V96 M80 96 C78 100.5 72 100.5 69 97 M80 96 C82 99.5 86.5 99.5 90 96.5" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M81.5 98.6 C84 98 88.5 98 89.6 103 C90.8 109.5 84.5 112 82.2 107.5 C81.2 105 81 101.5 81.5 98.6 Z" fill="#ff86b0" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M85.6 100.5 C86.2 103 86 105 85.4 107" stroke="#d65a86" stroke-width="1" fill="none" stroke-linecap="round"/>`,
  extras: `
    ${star(36, 14, 6, C.yellow, 10)}${star(126, 8, 5, C.cyan, -12)}${star(84, 2, 4.5, C.magenta, 20)}${star(146, 30, 3.6, C.yellow, 0)}
    <path d="M100 26 l6 -8 M108 32 l9 -4 M96 22 l1 -10" stroke="${C.yellow}" stroke-width="2" stroke-linecap="round" filter="url(#glowsm)"/>`,
};

// B: stuffed. Hamster cheeks full of chips, a chip clamped in his teeth, both eyes crossed looking at it.
const FACE_STUFFED = {
  cheeks: `
    <ellipse cx="41" cy="99" rx="20" ry="15" fill="url(#fur)"/>
    <ellipse cx="119" cy="99" rx="20" ry="15" fill="url(#fur)"/>
    <path d="M31 86 C17 91 17 111 34 115" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <path d="M129 86 C143 91 143 111 126 115" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <ellipse cx="40" cy="100" rx="13" ry="8" fill="url(#blush)"/><ellipse cx="120" cy="100" rx="13" ry="8" fill="url(#blush)"/>
    <path d="M30 96 C31 93 34 92 36 93 M124 93 C126 92 129 93 130 96" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round" opacity="0.9"/>`,
  eyes: `
    <circle cx="60" cy="74" r="10.5" fill="url(#iris)" stroke="${INK}" stroke-width="1.8" filter="url(#glowsm)"/>
    <ellipse cx="67.5" cy="78" rx="2.8" ry="4.2" fill="#1a1410"/>
    <circle cx="56" cy="70" r="2" fill="#fff"/>
    <path d="M49 61 C54 58 62 59 68 63" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    ${cyberHousing()}
    <circle cx="102" cy="74" r="9.5" fill="#061a1f" stroke="${C.cyan}" stroke-width="2" filter="url(#glowsm)"/>
    <circle cx="95.8" cy="78" r="3.6" fill="${C.cyan}" filter="url(#glowsm)"/>
    <circle cx="95.8" cy="78" r="1.2" fill="#e9feff"/>
    ${LED}`,
  mouth: `
    <path d="M80 93 V96" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <ellipse cx="80" cy="102" rx="9" ry="4.2" fill="#5a1530" stroke="${INK}" stroke-width="1.4"/>
    ${chip({ x: 81, y: 100.5, r: 13, tilt: 0.36, rot: -10, v: '100', glow: false })}
    <path d="M70.5 101 C74 105 86 105.5 90 101.5" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  whiskers: `<g stroke="#8f849c" stroke-width="1.2" fill="none" stroke-linecap="round"><path d="M50 95 C38 91 26 91 12 94"/><path d="M50 100 C38 101 27 104 14 110"/><path d="M110 95 C122 91 134 91 148 94"/><path d="M110 100 C122 101 133 104 146 110"/></g>`,
};

// C: jackpot scream. Bulging eye with a pinprick pupil, cyber lens flashing "21", jaw on the floor.
const FACE_SCREAM = {
  eyes: `
    <circle cx="59" cy="71" r="13.5" fill="url(#iris)" stroke="${INK}" stroke-width="1.8" filter="url(#glowsm)"/>
    <circle cx="60" cy="72" r="2" fill="#1a1410"/>
    <circle cx="54" cy="66" r="2.6" fill="#fff"/><circle cx="65" cy="77" r="1.3" fill="#fff"/>
    <path d="M44 52 C50 46 62 46 70 51" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    ${cyberHousing()}
    <g stroke="${C.yellow}" stroke-width="1.6" stroke-linecap="round" filter="url(#glowsm)">
      <path d="M102 57 V52 M118 60 L122 56 M86 60 L82 56 M123 74 H128"/>
    </g>
    <circle cx="102" cy="74" r="11" fill="#1d1a05" stroke="${C.yellow}" stroke-width="2.2" filter="url(#glowsm)"/>
    <text x="102" y="78.6" text-anchor="middle" font-family="${FONT_LOGO}" font-size="12" fill="${C.yellow}" filter="url(#glowsm)">21</text>
    ${LED}`,
  mouth: `
    <path d="M80 93 V95.5" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M65 97 C70 94 90 94 95 97 C97 109 89 119 80 119 C71 119 63 109 65 97 Z" fill="#5a1530" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M69 112 C73 105.5 87 105.5 91 112 C87 118 73 118 69 112 Z" fill="#ff86b0"/>
    <path d="M80 108 V114" stroke="#d65a86" stroke-width="1" stroke-linecap="round"/>
    <path d="M69 96.4 L71.6 102.5 L74.4 95.6 Z M85.6 95.6 L88.4 102.5 L91 96.4 Z" fill="#fff" stroke="${INK}" stroke-width="0.9" stroke-linejoin="round"/>
    <ellipse cx="80" cy="99.5" rx="2" ry="2.6" fill="#ff86b0" opacity="0.9"/>`,
  extras: `
    <path d="M24 108 C20 112 20 117 24 120 M136 108 C140 112 140 117 136 120" stroke="${C.cyan}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.8"/>
    <path d="M118 46 C116 50 118 53 121 53 C124 53 125 49 121 43 Z" fill="${C.cyan}" opacity="0.85"/>`,
};

// D: unbothered. Both eyes half-lidded, tiny tongue blep, a chip tower balanced on his head.
const FACE_BLEP = {
  eyes: `
    <path d="M48 74 C52 64 68 64 72 74 C68 82 52 82 48 74 Z" fill="url(#iris)" stroke="${INK}" stroke-width="1.8" filter="url(#glowsm)"/>
    <ellipse cx="61" cy="76" rx="2.4" ry="4" fill="#1a1410"/>
    <path d="M46.5 74.5 C51 63.5 69 63.5 73.5 74.5 Z" fill="#f4f0f6"/>
    <path d="M46 74.5 C54 72.8 66 72.8 74 74.5" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${cyberHousing()}
    <circle cx="102" cy="74" r="9" fill="#061a1f" stroke="${C.cyan}" stroke-width="2" filter="url(#glowsm)"/>
    <circle cx="102" cy="77.5" r="3.4" fill="${C.cyan}" filter="url(#glowsm)"/>
    <path d="M92.8 74.5 A9.2 9.2 0 0 1 111.2 74.5 Z" fill="url(#metal)" stroke="${INK}" stroke-width="1.4"/>
    <path d="M93.5 74.5 H110.5" stroke="#a9b4c3" stroke-width="1" opacity="0.8"/>
    ${LED}`,
  mouth: `
    <path d="M76 97.5 C75.6 107 84.4 107 84 97.5 Z" fill="#ff86b0" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M80 98.5 V103" stroke="#d65a86" stroke-width="1" stroke-linecap="round"/>
    <path d="M80 93 V96 M80 96 C78 98.5 73 98.5 70 97 M80 96 C82 98.5 87 98.5 90 97" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
};

// E: glitched. Spiral dizzy eye, cyber eye crashing (RGB split, ERR), wobbly mouth with a long tongue.
const FACE_GLITCH = {
  eyes: `
    <circle cx="60" cy="74" r="11.5" fill="url(#iris)" stroke="${INK}" stroke-width="1.8" filter="url(#glowsm)"/>
    <path d="M60 74 C60 72 62.5 72 62.5 74.2 C62.5 77 58 77.6 57 74.6 C55.8 70.6 61 68.4 64.5 71.2 C68 74.4 66 80.4 60.6 80.6 C54.4 80.8 51.6 74.6 54.4 69.6 C57 65.2 63.6 64.6 67.4 67.8" stroke="#1a1410" stroke-width="1.9" fill="none" stroke-linecap="round"/>
    <path d="M47 60 C51 62 60 63 70 58" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    ${cyberHousing()}
    <circle cx="102" cy="74" r="9.5" fill="#061a1f" stroke="${C.cyan}" stroke-width="2"/>
    <circle cx="99" cy="73" r="5" fill="${C.magenta}" opacity="0.85"/>
    <circle cx="105" cy="75" r="5" fill="${C.cyan}" opacity="0.85" style="mix-blend-mode:screen"/>
    <rect x="86" y="69" width="34" height="3" fill="${C.cyan}" opacity="0.9"/>
    <rect x="92" y="78" width="30" height="2.4" fill="${C.magenta}" opacity="0.9"/>
    <rect x="84" y="83" width="14" height="1.6" fill="${C.yellow}" opacity="0.9"/>
    <path d="M119 60 L125 55 L122 54 L128 48 M118 86 L124 90 L121 91 L127 96" stroke="${C.yellow}" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round" filter="url(#glowsm)"/>
    <text x="128" y="70" font-family="${FONT_NUM}" font-size="7" fill="${C.magenta}" filter="url(#glowsm)">ERR</text>`,
  mouth: `
    <path d="M80 93 V95.5" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M68 99 C70 95 73 95 74 98 C75.5 101.5 78.5 101.5 80 98 C81.5 94.5 84.5 94.5 86 98 C87 101 90 101 92 97 C91 105 85 108 80 107 C74 108 68 105 68 99 Z" fill="#5a1530" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M73 103 C75 101 80 101 82 103 C84 108 83 116 78.5 117 C74 117.5 72.5 112 73 103 Z" fill="#ff86b0" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M77.5 104 V113" stroke="#d65a86" stroke-width="1" stroke-linecap="round"/>
    <path d="M83 106 C84 110 85 112 84.6 115 C84.3 117.4 86.6 117.6 86.6 115.2 C86.6 112.6 85 109 83 106 Z" fill="${C.cyan}" opacity="0.75"/>`,
};

/* ------------------------------------------------------------------ scenes */

function svgDoc(title, body, extraDefs = '') {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">
  <title>${title}</title>${defs()}
  <defs>${BG_BLUR}${extraDefs}</defs>
${body}
</svg>
`;
}

// Place the 160x170 cat: x,y = top-left, s = scale.
const place = (svg, x, y, s, rot = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${rot} ${80 * s} ${85 * s}) scale(${s})" filter="url(#shadow)">${svg}</g>`;

function optionA() {
  // Chip shower: text left, Lucky Byte on the right getting bonked by a falling chip.
  const catX = 690;
  const catY = 150;
  const s = 2.75; // 440 x 468
  const body = `
  ${background({ glows: [{ x: 930, y: 330, r: 260, c: C.cyan, o: 0.2 }, { x: 160, y: 520, r: 220, c: C.magenta, o: 0.16 }] })}
  ${rain(7, 30, { x: 40, y: 20, w: 1130, h: 540 }, { avoid: [{ x: 60, y: 76, w: 600, h: 470 }, { x: 740, y: 170, w: 400, h: 450 }], rMin: 14, rMax: 36 })}
  ${place(cat({ face: FACE_BONKED }), catX, catY, s, -4)}
  <path d="M904 214 C918 150 948 120 990 96" stroke="${C.yellow}" stroke-width="2.5" fill="none" stroke-dasharray="3 9" stroke-linecap="round" opacity="0.6"/>
  ${chip({ x: 918, y: 214, r: 34, tilt: 0.42, rot: 24, v: '100' })}
  ${chip({ x: catX + 40, y: catY + 10, r: 26, tilt: 0.7, rot: -20, v: '5', streak: 70 })}
  ${stack({ x: 730, y: 596, r: 34, n: 4, v: '25' })}
  ${stack({ x: 1080, y: 596, r: 30, n: 6, v: '1' })}
  ${mono('&gt; lucky_byte.exe: ow', 70, 110, 22, C.cyan, 'start', 0.75)}
  ${wordmarkStack(70, 236, 96)}
  ${freeChipsLine(74, 412, 40)}
  ${tagline('Bank your wins. Climb the leaderboard.', 74, 470, 30, { color: C.muted, weight: 600, spacing: 0.02 })}
  ${overlay()}`;
  return svgDoc('Daily Blackjack: chips raining on a bonked Lucky Byte', body);
}

function optionB() {
  // Buried: a mountain of chips across the bottom, only the stuffed-cheek, cross-eyed face poking out.
  const rand = rng(21);
  let pile = '';
  // pile: layers of chips lying mostly flat, sloping down from the centre
  const items = [];
  for (let i = 0; i < 230; i++) {
    const x = 20 + rand() * 1160;
    const dist = Math.abs(x - 600) / 600;
    const top = 470 + dist * dist * 120;
    const y = top + rand() * (H - top + 30);
    items.push({ x, y, r: 24 + rand() * 20, tilt: 0.32 + rand() * 0.4, rot: -25 + rand() * 50, v: CHIPS[Math.floor(rand() * CHIPS.length)].v, glow: false });
  }
  items.sort((a, b) => a.y - b.y);
  pile = items.map((c) => chip(c)).join('');
  // the front of the pile, drawn after the cat so he sinks into it
  const front = [];
  for (let i = 0; i < 26; i++) {
    const x = 400 + rand() * 400;
    front.push({ x, y: 540 + rand() * 90, r: 30 + rand() * 16, tilt: 0.35 + rand() * 0.35, rot: -20 + rand() * 40, v: CHIPS[Math.floor(rand() * CHIPS.length)].v, glow: false });
  }
  front.sort((a, b) => a.y - b.y);
  const s = 2.95;
  const body = `
  ${background({ glows: [{ x: 600, y: 470, r: 320, c: C.yellow, o: 0.12 }, { x: 140, y: 120, r: 200, c: C.cyan, o: 0.14 }, { x: 1080, y: 140, r: 200, c: C.magenta, o: 0.14 }] })}
  ${rain(11, 18, { x: 40, y: 150, w: 1120, h: 300 }, { avoid: [{ x: 340, y: 150, w: 520, h: 360 }], rMin: 14, rMax: 30 })}
  ${wordmarkLine(600, 118, 84)}
  ${pile}
  ${place(cat({ face: FACE_STUFFED, paws: 'none' }), 600 - 80 * s, 150, s, 3)}
  ${front.map((c) => chip(c)).join('')}
  ${chip({ x: 505, y: 196, r: 26, tilt: 0.55, rot: -24, v: '25', streak: 70 })}
  ${chip({ x: 712, y: 168, r: 22, tilt: 0.4, rot: 30, v: '5', streak: 60 })}
  <g filter="url(#shadow)">
    <path d="M330 548 H870 L890 566 V608 H350 L330 590 Z" fill="${C.bg}" fill-opacity="0.85" stroke="${C.yellow}" stroke-width="2"/>
  </g>
  ${freeChipsLine(600, 591, 32, 'middle')}
  ${overlay()}`;
  return svgDoc('Daily Blackjack: Lucky Byte buried in chips with his cheeks stuffed', body);
}

function optionC() {
  // Jackpot: a burst behind a screaming Lucky Byte, chips exploding outward.
  const cx = 300;
  const cy = 330;
  let rays = '';
  for (let i = 0; i < 24; i++) {
    const a1 = (i / 24) * Math.PI * 2;
    const a2 = a1 + Math.PI / 24;
    const R = 900;
    rays += `<path d="M${cx} ${cy} L${f(cx + R * Math.cos(a1))} ${f(cy + R * Math.sin(a1))} L${f(cx + R * Math.cos(a2))} ${f(cy + R * Math.sin(a2))} Z" fill="${i % 3 === 0 ? C.magenta : i % 3 === 1 ? C.yellow : C.cyan}" opacity="0.09"/>`;
  }
  // chips flying out from the centre
  const rand = rng(5);
  const fly = [];
  for (let i = 0; i < 400 && fly.length < 30; i++) {
    const a = rand() * Math.PI * 2;
    const d = 235 + rand() * 340;
    const x = cx + Math.cos(a) * d * 1.2;
    const y = cy + Math.sin(a) * d * 0.85;
    const r = 15 + rand() * 24;
    if (x + r > 585 && y + r > 105 && y - r < 530) continue; // keep the text clear
    if (x + r > 95 && x - r < 345 && y + r > 50 && y - r < 150) continue; // and the "AAAA!"
    if (x - r < 24 || x + r > 1176 || y - r < 20 || y + r > 612) continue;
    if (fly.some((o) => Math.hypot(o.x - x, o.y - y) < (o.r + r) * 1.1)) continue;
    fly.push({ x, y, r, tilt: 0.25 + rand() * 0.7, rot: (a * 180) / Math.PI + 90, v: CHIPS[Math.floor(rand() * CHIPS.length)].v });
  }
  // short speed lines behind each chip, pointing back at the cat
  const trails = fly
    .map((c) => {
      const dx = c.x - cx;
      const dy = c.y - cy;
      const d = Math.hypot(dx, dy);
      const ux = dx / d;
      const uy = dy / d;
      const a = c.r * 1.3;
      const b = a + 40 + c.r * 2;
      return [-0.45, 0.45]
        .map((o) => `<line x1="${f(c.x - ux * b - uy * o * c.r)}" y1="${f(c.y - uy * b + ux * o * c.r)}" x2="${f(c.x - ux * a - uy * o * c.r)}" y2="${f(c.y - uy * a + ux * o * c.r)}" stroke="${chipOf(c.v).c}" stroke-width="2.4" stroke-linecap="round" opacity="0.45"/>`)
        .join('');
    })
    .join('');
  const s = 2.5;
  const body = `
  ${background({ glows: [{ x: cx, y: cy, r: 280, c: C.yellow, o: 0.22 }, { x: 980, y: 520, r: 220, c: C.magenta, o: 0.16 }] })}
  ${rays}
  ${trails}
  ${fly.sort((a, b) => a.r - b.r).map(chip).join('')}
  ${place(cat({ face: FACE_SCREAM, paws: 'up' }), cx - 80 * s, cy - 85 * s + 20, s)}
  <text x="${cx - 175}" y="120" font-family="${FONT_LOGO}" font-size="44" fill="${C.yellow}" transform="rotate(-12 ${cx - 175} 120)" filter="url(#glow)">AAAA!</text>
  ${mono('// JACKPOT_DETECTED', 604, 150, 24, C.magenta, 'start', 0.9)}
  ${wordmarkStack(600, 262, 92)}
  ${freeChipsLine(604, 426, 33)}
  ${tagline('Bank your wins. Climb the leaderboard.', 604, 482, 27, { color: C.muted, weight: 600, spacing: 0.02 })}
  ${overlay()}`;
  return svgDoc('Daily Blackjack: Lucky Byte screaming at a jackpot of chips', body);
}

function optionD() {
  // Minimal: the logo big and centred, a small unbothered Lucky Byte peeking up with a chip tower on his head.
  const s = 1.9;
  const catX = 838;
  const catY = 350;
  const headTop = catY + 38 * s; // y of the top of his head between the ears
  const body = `
  ${background({ glows: [{ x: 600, y: 260, r: 300, c: C.cyan, o: 0.13 }, { x: 1040, y: 560, r: 160, c: C.yellow, o: 0.12 }] })}
  ${chip({ x: 160, y: 140, r: 22, tilt: 0.5, rot: 25, v: '1', streak: 60 })}
  ${chip({ x: 300, y: 520, r: 18, tilt: 0.3, rot: -30, v: '500', streak: 50 })}
  ${chip({ x: 820, y: 110, r: 24, tilt: 0.6, rot: -15, v: '25', streak: 70 })}
  ${chip({ x: 1010, y: 168, r: 28, tilt: 0.45, rot: 20, v: '1K', streak: 80 })}
  ${wordmarkLine(560, 300, 104)}
  ${freeChipsLine(560, 400, 42, 'middle')}
  ${mono('BANK YOUR WINS · CLIMB THE LEADERBOARD', 560, 462, 24, C.muted, 'middle')}
  ${place(cat({ face: FACE_BLEP }), catX, catY, s)}
  ${stack({ x: catX + 80 * s + 4, y: headTop - 6, r: 24, n: 4, v: '100' })}
  ${overlay()}`;
  return svgDoc('Daily Blackjack: big logo with a small, unbothered Lucky Byte', body);
}

function optionE() {
  // Glitch: Lucky Byte's cyber eye crashing under a chip storm, with RGB-split slices.
  const s = 2.12;
  const catX = 600 - 80 * s;
  const catY = 104;
  const slices = [
    { y: 180, h: 10, dx: 18, c: C.cyan },
    { y: 300, h: 6, dx: -22, c: C.magenta },
    { y: 418, h: 12, dx: 14, c: C.yellow },
  ]
    .map((g) => `<rect x="0" y="${g.y}" width="${W}" height="${g.h}" fill="${g.c}" opacity="0.08"/><rect x="${300 + g.dx * 4}" y="${g.y}" width="${600}" height="${g.h / 3}" fill="${g.c}" opacity="0.5"/>`)
    .join('');
  const body = `
  ${background({ glows: [{ x: 600, y: 330, r: 260, c: C.magenta, o: 0.18 }, { x: 180, y: 160, r: 180, c: C.cyan, o: 0.14 }, { x: 1020, y: 160, r: 180, c: C.cyan, o: 0.14 }] })}
  ${rain(3, 34, { x: 40, y: 30, w: 1120, h: 560 }, { avoid: [{ x: 400, y: 90, w: 400, h: 390 }, { x: 40, y: 470, w: 1120, h: 140 }, { x: 60, y: 66, w: 340, h: 44 }, { x: 870, y: 66, w: 270, h: 44 }], rMin: 14, rMax: 34 })}
  <g opacity="0.55" transform="translate(-7 0)"><g style="mix-blend-mode:screen">${place(cat({ face: FACE_GLITCH, paws: 'wave' }), catX, catY, s, 5).replace('filter="url(#shadow)"', '')}</g></g>
  ${place(cat({ face: FACE_GLITCH, paws: 'wave' }), catX, catY, s, 5)}
  ${slices}
  ${mono('ERR 0x21: TOO.MANY.CHIPS', 70, 96, 22, C.magenta, 'start', 0.9)}
  ${mono('[ rebooting dealer... ]', 1130, 96, 22, C.cyan, 'end', 0.8)}
  <g transform="translate(-4 0)" opacity="0.6">${wordmarkLine(600, 540, 74).replaceAll('filter="url(#glow)"', '').replace(`fill="${C.yellow}"`, `fill="${C.magenta}"`).replace(`fill="${C.cyan}"`, `fill="${C.magenta}"`)}</g>
  ${wordmarkLine(600, 540, 74)}
  ${freeChipsLine(600, 596, 32, 'middle')}
  ${overlay()}`;
  return svgDoc('Daily Blackjack: glitching Lucky Byte in a chip storm', body);
}

const options = { a: optionA, b: optionB, c: optionC, d: optionD, e: optionE };
for (const [k, fn] of Object.entries(options)) {
  writeFileSync(`${OUT}option-${k}.svg`, fn());
  console.log(`option-${k}.svg`);
}
