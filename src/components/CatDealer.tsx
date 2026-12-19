import type { DealerMood } from '../lib/dealer.ts';

const MOUTH: Record<DealerMood, string> = {
  idle: 'M75 83 Q70 89 65 86 M75 83 Q80 89 85 86',
  shocked: 'M70 88 Q75 95 80 88 Q75 84 70 88 Z',
  annoyed: 'M66 88 L84 88',
  smug: 'M64 86 Q76 92 88 82',
};

/** The house: a black cat in a tux, whose glowing eyes react to the round. */
export function CatDealer({ mood }: { mood: DealerMood }) {
  return (
    <svg className={`cat cat-${mood}`} viewBox="0 0 150 160" role="img" aria-label={`Cat dealer, looking ${mood}`}>
      {/* suit */}
      <path d="M18 160 L34 112 Q75 96 116 112 L132 160 Z" fill="#14101c" stroke="#2c2438" strokeWidth="2" />
      <path d="M62 106 L75 140 L88 106 Q75 101 62 106 Z" fill="#f2eef8" />
      <path d="M40 112 L62 106 L72 150 Z" fill="#1d1728" />
      <path d="M110 112 L88 106 L78 150 Z" fill="#1d1728" />
      <rect className="cat-pocket" x="96" y="124" width="12" height="3" rx="1" />
      <path className="cat-bow" d="M75 110 L62 103 L62 117 Z M75 110 L88 103 L88 117 Z" />
      <circle cx="75" cy="110" r="3" fill="#14101c" />
      {/* ears */}
      <path d="M32 58 L36 14 L62 40 Z" fill="#0c0a10" />
      <path d="M118 58 L114 14 L88 40 Z" fill="#0c0a10" />
      <path d="M38 48 L40 25 L54 39 Z" fill="#2a1a33" />
      <path d="M112 48 L110 25 L96 39 Z" fill="#2a1a33" />
      {/* head */}
      <ellipse cx="75" cy="66" rx="44" ry="38" fill="#0c0a10" />
      {mood === 'annoyed' && <path d="M46 50 L68 56 M104 50 L82 56" stroke="#3a2a44" strokeWidth="3" strokeLinecap="round" />}
      <ellipse className="cat-eye" cx="58" cy="62" rx="10" ry="8" />
      <ellipse className="cat-eye" cx="92" cy="62" rx="10" ry="8" />
      {/* pupils: slits normally, wide when shocked */}
      {mood === 'shocked' ? (
        <>
          <circle cx="58" cy="62" r="5" fill="#050308" />
          <circle cx="92" cy="62" r="5" fill="#050308" />
        </>
      ) : (
        mood !== 'smug' && (
          <>
            <ellipse cx="58" cy="62" rx="2" ry="6.5" fill="#050308" />
            <ellipse cx="92" cy="62" rx="2" ry="6.5" fill="#050308" />
          </>
        )
      )}
      {/* nose, mouth, whiskers */}
      <path d="M71 78 L79 78 L75 83 Z" fill="#3a2a44" />
      <path d={MOUTH[mood]} stroke="#3a2a44" strokeWidth="2" fill={mood === 'shocked' ? '#3a2a44' : 'none'} strokeLinecap="round" />
      <path
        d="M50 80 L22 76 M50 84 L24 88 M100 80 L128 76 M100 84 L126 88"
        stroke="#4a3c58"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
