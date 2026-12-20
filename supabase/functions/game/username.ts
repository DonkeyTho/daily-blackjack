// 3 to 20 letters, digits or underscores, with at least one letter or digit ("___" looks blank).
const FORMAT = /^(?=.*[A-Za-z0-9])[A-Za-z0-9_]{3,20}$/;

// Digits commonly used in place of letters ("sh1t", "4dm1n", "n1gg3r").
const LOOKALIKES: Record<string, string> = {
  '0': 'o', '1': 'i', '2': 'z', '3': 'e', '4': 'a', '5': 's', '6': 'g', '7': 't', '8': 'b', '9': 'g',
};

// Blocked anywhere in the name. Kept to fragments that are (almost) never part of an innocent word.
const BLOCKED_ANYWHERE = [
  // could pass for staff
  'admin', 'moderator', 'official', 'support', 'staff',
  // profanity and sexual terms
  'fuck', 'fuk', 'shit', 'cunt', 'bitch', 'whore', 'slut', 'dick', 'cock', 'pussy', 'penis', 'vagina',
  'porn', 'blowjob', 'jizz', 'dildo', 'boob', 'tits', 'rapist', 'molest', 'pedo', 'paedo', 'kunt',
  // slurs and hate
  'nigg', 'nigr', 'niga', 'negro', 'fag', 'retard', 'tranny', 'chink', 'kike', 'wetback', 'beaner',
  'gook', 'raghead', 'towelhead', 'dyke', 'nazi', 'hitler', 'kkk', 'siegheil', 'heilhitler',
  'whitepower', 'whitepride', 'holocaust', 'genocide', 'jihad', 'killall',
];

// Blocked only as a whole name or a whole word of it (split on _, camelCase and digits): these are
// also parts of innocent words (scrape, spicy, raccoon, cucumber, analyst, homework, crisis).
const BLOCKED_WORDS = [
  'rape', 'raper', 'rapes', 'spic', 'coon', 'cum', 'anal', 'anus', 'homo', 'jap', 'paki', 'nig', 'ass', 'sex', 'kys', 'isis',
  'sandnigger',
  // could pass for staff
  'mod', 'mods', 'owner', 'dev', 'devs', 'devteam', 'gm',
];

// Innocent words that contain a blocked fragment (the "Scunthorpe problem"). Removed before checking.
const ALLOWED = [
  'therapist', 'scunthorpe', 'peacock', 'hancock', 'cockatoo', 'cockpit', 'shuttlecock', 'dickens',
  'torpedo', 'speedo', 'pedometer', 'montenegro',
];

export type UsernameProblem = 'format' | 'blocked';

/** Lowercase, look-alike digits turned into letters. */
function normalize(text: string): string {
  return text.toLowerCase().replace(/\d/g, (d) => LOOKALIKES[d] ?? d);
}

/** "fuuuuck" → "fuck". */
function collapseRepeats(text: string): string {
  return text.replace(/(.)\1+/g, '$1');
}

function withoutAllowed(text: string): string {
  return ALLOWED.reduce((t, ok) => t.replaceAll(ok, ''), text);
}

/**
 * Folds letters that pass for each other, applied to the name and the blocked words alike:
 * i and l ("shlt", "nlgga"), v and u ("fvck"), ph and f ("phuck").
 */
function fold(text: string): string {
  return text.replace(/ph/g, 'f').replace(/[il]/g, 'l').replace(/v/g, 'u');
}

const BLOCKED_ANYWHERE_FOLDED = BLOCKED_ANYWHERE.map(fold);
const BLOCKED_WORDS_FOLDED = BLOCKED_WORDS.map(fold);

/**
 * Checks a requested username. Blocking is deliberately strict: a rejected name only means
 * picking another, while a slur on a public leaderboard can't be taken back.
 * Names that slip through can be hidden with `profiles.hidden` (see the README).
 */
export function checkUsername(name: string): UsernameProblem | null {
  if (!FORMAT.test(name)) return 'format';

  // 1. Fragments anywhere: "xXSh1tLordXx", "f_u_c_k", "fuuuck".
  const squashed = withoutAllowed(normalize(name).replace(/_/g, ''));
  for (const text of [squashed, collapseRepeats(squashed)]) {
    if (BLOCKED_ANYWHERE.some((word) => text.includes(word))) return 'blocked';
    const folded = fold(text);
    if (BLOCKED_ANYWHERE_FOLDED.some((word) => folded.includes(word))) return 'blocked';
  }

  // 2. Whole words: "rape", "Big_Rape", "BigRape", "rape69", "c4m" style look-alikes.
  const parts = name.split(/_|(?<=[a-z])(?=[A-Z])|(?<=[A-Za-z])(?=\d)|(?<=\d)(?=[A-Za-z])/);
  const words = [
    squashed,
    ...parts.map((p) => p.toLowerCase()),
    ...parts.map(normalize),
    name.replace(/\d+/g, '').replace(/_/g, '').toLowerCase(),
  ].filter(Boolean);
  if (words.some((w) => BLOCKED_WORDS.includes(w) || BLOCKED_WORDS.includes(collapseRepeats(w)))) return 'blocked';
  if (words.some((w) => BLOCKED_WORDS_FOLDED.includes(fold(w)) || BLOCKED_WORDS_FOLDED.includes(fold(collapseRepeats(w))))) {
    return 'blocked';
  }

  return null;
}
