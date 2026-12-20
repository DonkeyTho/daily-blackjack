import { useId } from 'react';
import type { DealerMood } from '../lib/dealer.ts';

const INK = '#2b2233';

// The head and ears as one outline, with fluffy cheeks. Also used to clip the calico patches.
const HEAD =
  'M28 78 C24 60 26 44 30 28 C31 20 36 18 42 24 C48 30 54 36 60 40 C72 36 88 36 100 40 ' +
  'C106 36 112 30 118 24 C124 18 129 20 130 28 C134 44 136 60 132 78 C138 84 136 92 130 94 ' +
  'C132 100 126 106 120 106 C108 116 92 120 80 120 C68 120 52 116 40 106 C34 106 28 100 30 94 ' +
  'C24 92 22 84 28 78 Z';

const BODY = 'M36 166 C30 140 40 118 60 112 L100 112 C120 118 130 140 124 166 C106 171 54 171 36 166 Z';

/**
 * Lucky Byte, the house: a calico lucky cat with one glowing eye and one cyber implant,
 * waving a paw and holding a "21" coin. The face changes with the round.
 */
export function CatDealer({ mood }: { mood: DealerMood }) {
  // Unique ids so gradients don't clash when two cats are on the page.
  const id = useId().replace(/:/g, '');
  const ref = (name: string) => `url(#${id}-${name})`;

  return (
    <svg className={`cat cat-${mood}`} viewBox="0 0 160 170" role="img" aria-label={`Lucky Byte the dealer, looking ${mood}`}>
      <defs>
        <radialGradient id={`${id}-fur`} cx="45%" cy="38%" r="70%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.65" stopColor="#f1ecf4" />
          <stop offset="1" stopColor="#d6cce0" />
        </radialGradient>
        <linearGradient id={`${id}-orange`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f7b45e" />
          <stop offset="1" stopColor="#df7d2c" />
        </linearGradient>
        <linearGradient id={`${id}-black`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a3242" />
          <stop offset="1" stopColor="#1c1722" />
        </linearGradient>
        <linearGradient id={`${id}-pink`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb7cc" />
          <stop offset="1" stopColor="#f48aa8" />
        </linearGradient>
        <radialGradient id={`${id}-iris`} cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#fffbc2" />
          <stop offset="0.55" stopColor="#f6ff3b" />
          <stop offset="1" stopColor="#bfc800" />
        </radialGradient>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c8899" />
          <stop offset="0.5" stopColor="#4a5566" />
          <stop offset="1" stopColor="#2a3240" />
        </linearGradient>
        <radialGradient id={`${id}-gold`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff1a8" />
          <stop offset="0.5" stopColor="#ffd23d" />
          <stop offset="1" stopColor="#c08a00" />
        </radialGradient>
        <linearGradient id={`${id}-collar`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff5a92" />
          <stop offset="1" stopColor="#c40f4e" />
        </linearGradient>
        <radialGradient id={`${id}-blush`}>
          <stop offset="0" stopColor="#ff1f6b" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ff1f6b" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-head`}>
          <path d={HEAD} />
        </clipPath>
        <clipPath id={`${id}-body`}>
          <path d={BODY} />
        </clipPath>
      </defs>

      {/* body, with a patch and chest fluff */}
      <path d={BODY} fill={ref('fur')} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <g clipPath={ref('body')}>
        <path d="M30 150 C40 138 56 144 56 158 C56 170 40 174 30 168 Z" fill={ref('orange')} />
        <path d="M112 136 C120 130 132 136 130 150 C126 156 116 152 112 136 Z" fill={ref('black')} />
      </g>
      <path
        d="M66 130 C69 136 72 133 74 139 C76 134 79 136 80 141 C81 136 84 134 86 139 C88 133 91 136 94 130"
        stroke={INK}
        strokeWidth="1.3"
        fill="none"
        strokeLinecap="round"
        opacity="0.55"
      />

      {/* the "21" coin and the paw holding it */}
      <g className="cat-coin">
        <ellipse cx="58" cy="148" rx="17" ry="12" fill={ref('gold')} stroke="#8a6400" strokeWidth="1.6" />
        <ellipse cx="58" cy="148" rx="12.5" ry="8.4" fill="none" stroke="#a87a00" strokeWidth="1" />
        <text x="58" y="152.5" textAnchor="middle" fontFamily="Audiowide, sans-serif" fontSize="12" fill="#6e4f00">
          21
        </text>
        <path d="M52 140.5 C54 139.5 57 139.5 59 140.5" stroke="#fff6c8" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
      </g>
      <path
        d="M38 158 C38 150 48 147 55 151 C60 155 58 163 50 165 C43 166 38 162 38 158 Z"
        fill={ref('fur')}
        stroke={INK}
        strokeWidth="1.8"
      />
      <path d="M45 151.5 C45.5 154 45.5 156 45 158 M51 151 C51.5 153.5 51.5 155.5 51 157.5" stroke={INK} strokeWidth="1" opacity="0.5" fill="none" />

      {/* collar and bell, tucked under the chin */}
      <path
        d="M50 114 C66 122 94 122 110 114 L110 120 C94 129 66 129 50 120 Z"
        fill={ref('collar')}
        stroke={INK}
        strokeWidth="1.6"
        className="cat-collar"
      />
      <circle cx="80" cy="130" r="7" fill={ref('gold')} stroke="#8a6400" strokeWidth="1.4" />
      <path d="M75.5 131.5 H84.5 M80 131.5 V136" stroke="#7a5a00" strokeWidth="1.3" strokeLinecap="round" />
      <ellipse cx="77.5" cy="127" rx="2" ry="1.3" fill="#fff" opacity="0.85" />

      {/* head: fur, calico patches, inner ears, tufts */}
      <path d={HEAD} fill={ref('fur')} />
      <g clipPath={ref('head')}>
        <path d="M18 18 C40 12 64 28 62 46 C58 60 42 62 30 72 C20 60 14 34 18 18 Z" fill={ref('orange')} />
        <path d="M96 36 C104 20 128 8 142 24 C144 46 140 64 128 68 C118 58 106 48 96 36 Z" fill={ref('black')} />
        <path d="M74 46 C77 42 84 42 86 47 C84 51 77 51 74 46 Z" fill={ref('orange')} opacity="0.9" />
        <ellipse cx="80" cy="104" rx="30" ry="14" fill="#ffffff" opacity="0.55" />
      </g>
      <path d={HEAD} fill="none" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M36 32 C38 27 42 27 46 31 C50 35 53 38 55 42 C47 44 40 50 36 57 C34 48 34 39 36 32 Z" fill={ref('pink')} opacity="0.95" />
      <path d="M124 32 C122 27 118 27 114 31 C110 35 107 38 105 42 C113 44 120 50 124 57 C126 48 126 39 124 32 Z" fill={ref('pink')} opacity="0.9" />
      <path d="M39 40 C41 44 42 47 42 51 M121 40 C119 44 118 47 118 51" stroke="#fff" strokeWidth="1.2" opacity="0.7" fill="none" strokeLinecap="round" />
      <path d="M73 39 C74 34 76 34 77 39 M79 38 C80 32 82 32 83 38" stroke={INK} strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <path d="M27 86 L21 87 M28 92 L23 95 M133 86 L139 87 M132 92 L137 95" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />

      {/* cheeks */}
      <ellipse cx="44" cy="94" rx="10" ry="6" fill={ref('blush')} />
      <ellipse cx="116" cy="94" rx="10" ry="6" fill={ref('blush')} />

      <NaturalEye mood={mood} iris={ref('iris')} />
      <CyberEye mood={mood} metal={ref('metal')} />

      {/* nose */}
      <path d="M76 88 C76 85 84 85 84 88 C84 90 81 92 80 93 C79 92 76 90 76 88 Z" fill="#e8789c" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      <ellipse cx="78.5" cy="87.3" rx="1.6" ry="0.9" fill="#fff" opacity="0.8" />
      <Mouth mood={mood} />

      {/* whiskers */}
      <g stroke="#8f849c" strokeWidth="1.2" fill="none" strokeLinecap="round">
        <path d="M56 92 C44 88 34 88 22 90" />
        <path d="M56 96 C44 96 35 98 24 103" />
        <path d="M104 92 C116 88 126 88 138 90" />
        <path d="M104 96 C116 96 125 98 136 103" />
      </g>

      {/* the waving paw, in front */}
      <g className="cat-paw">
        <path
          d="M104 134 C112 120 117 102 120 90 C121 81 130 76 137 80 C145 84 146 95 140 101 C134 106 130 114 125 131 C121 141 113 147 106 145 Z"
          fill={ref('fur')}
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <ellipse cx="133" cy="92" rx="4.6" ry="3.8" fill={ref('pink')} />
        <circle cx="127.6" cy="85.4" r="1.9" fill={ref('pink')} />
        <circle cx="132.6" cy="83" r="1.9" fill={ref('pink')} />
        <circle cx="137.8" cy="85.6" r="1.9" fill={ref('pink')} />
        <path d="M148 74 C152 78 152 84 149 88 M153 68 C159 74 159 86 154 92" stroke="#00f0ff" strokeWidth="1.6" fill="none" strokeLinecap="round" className="cat-glow-cyan" />
      </g>
    </svg>
  );
}

/** His left eye: a glowing yellow cat eye. */
function NaturalEye({ mood, iris }: { mood: DealerMood; iris: string }) {
  if (mood === 'sleepy') {
    return <path d="M48 74 C54 80 66 80 72 74" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />;
  }
  if (mood === 'smug') {
    return <path d="M48 77 C54 68 66 68 72 77" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />;
  }
  if (mood === 'annoyed') {
    return (
      <g>
        <path d="M48 75 C52 77 68 77 72 75 C68 83 52 83 48 75 Z" fill={iris} stroke={INK} strokeWidth="1.6" className="cat-glow-yellow" />
        <ellipse cx="60" cy="78" rx="2.2" ry="3" fill="#1a1410" />
        <path d="M45 75 L75 73.5" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M47 64 L70 68" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      </g>
    );
  }
  if (mood === 'shocked') {
    return (
      <g>
        <circle cx="60" cy="73" r="11" fill={iris} stroke={INK} strokeWidth="1.8" className="cat-glow-yellow" />
        <circle cx="60" cy="74" r="3" fill="#1a1410" />
        <circle cx="56" cy="69" r="2.4" fill="#fff" />
        <path d="M49 59 C54 55 62 55 68 58" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g className="cat-blink">
      <path d="M48 74 C52 64 68 64 72 74 C68 82 52 82 48 74 Z" fill={iris} stroke={INK} strokeWidth="1.8" className="cat-glow-yellow" />
      <ellipse cx="60" cy="74" rx="2.6" ry="6.6" fill="#1a1410" />
      <circle cx="56.5" cy="70" r="2" fill="#fff" />
      <path d="M46.5 72 C52 62 68 62 73.5 72" stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </g>
  );
}

/** His right eye: a cyber implant with a glowing lens. */
function CyberEye({ mood, metal }: { mood: DealerMood; metal: string }) {
  const lens = mood === 'annoyed' ? '#ff1f6b' : mood === 'sleepy' ? '#2f6f78' : '#00f0ff';
  const glow = mood === 'annoyed' ? 'cat-glow-magenta' : mood === 'sleepy' ? '' : 'cat-glow-cyan';
  return (
    <g>
      <path
        d="M86 62 C92 57 112 57 118 63 C121 71 121 80 116 86 C108 91 94 91 88 86 C84 80 83 68 86 62 Z"
        fill={metal}
        stroke={INK}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M89 66 L93 63.5 M113 63 L117 67 M88 82 L91 85" stroke="#1a2029" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="90.5" cy="74" r="1" fill="#a9b4c3" />
      <circle cx="114" cy="78" r="1" fill="#a9b4c3" />
      <path d="M118 68 C124 64 126 56 124 50" stroke="#3a4452" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <circle cx="102" cy="74" r={mood === 'shocked' ? 10.5 : 9} fill="#061a1f" stroke={lens} strokeWidth="2" className={glow} />
      {mood === 'sleepy' ? (
        <path d="M95.5 75 H108.5" stroke={lens} strokeWidth="2.4" strokeLinecap="round" />
      ) : mood === 'smug' ? (
        <path d="M95.5 75 C99 79 105 79 108.5 75" stroke={lens} strokeWidth="2.6" fill="none" strokeLinecap="round" className={glow} />
      ) : (
        <>
          <circle cx="102" cy="74" r={mood === 'shocked' ? 6 : 4.5} fill={lens} className={glow} />
          <circle cx="102" cy="74" r="1.6" fill="#e9feff" />
          <path d="M102 66.5 V68 M102 80 V81.5 M94.5 74 H96 M108 74 H109.5" stroke={lens} strokeWidth="1.2" strokeLinecap="round" />
        </>
      )}
      {mood !== 'sleepy' && <circle cx="115.5" cy="84.5" r="1.6" fill="#ff1f6b" className="cat-glow-magenta cat-led" />}
    </g>
  );
}

function Mouth({ mood }: { mood: DealerMood }) {
  const line = { stroke: INK, strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const };
  if (mood === 'sleepy') {
    return (
      <g>
        <path d="M80 93 V96" {...line} />
        <ellipse cx="80" cy="100" rx="2.6" ry="2.2" fill="#5a1530" stroke={INK} strokeWidth="1.3" />
        <g className="cat-zzz" fontFamily="Audiowide, sans-serif" fill="#00f0ff">
          <text x="120" y="52" fontSize="11">z</text>
          <text x="130" y="40" fontSize="14">z</text>
          <text x="142" y="25" fontSize="17">Z</text>
        </g>
      </g>
    );
  }
  if (mood === 'shocked') {
    return (
      <g>
        <path d="M80 93 V95" {...line} />
        <ellipse cx="80" cy="101" rx="5" ry="6" fill="#5a1530" stroke={INK} strokeWidth="1.6" />
        <path d="M76.5 104 C78 101.5 82 101.5 83.5 104" fill="#ff86b0" />
      </g>
    );
  }
  if (mood === 'annoyed') {
    return (
      <g>
        <path d="M80 93 V96" {...line} />
        <path d="M71 100 C75 97 85 97 89 100" {...line} />
      </g>
    );
  }
  if (mood === 'smug') {
    return <path d="M80 93 V96 M80 96 C77 102 70 101 67 96 M80 96 C83 102 90 101 93 96" {...line} />;
  }
  // idle: a ":3" mouth with the tongue poking out
  return (
    <g>
      <path d="M77 98.5 C77 105 83 105 83 98.5 Z" fill="#ff86b0" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M80 99.5 V102" stroke="#d65a86" strokeWidth="1" strokeLinecap="round" />
      <path d="M80 93 V96 M80 96 C78 100 72 100 70 96 M80 96 C82 100 88 100 90 96" {...line} />
    </g>
  );
}
