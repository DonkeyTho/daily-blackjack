const FORMAT = /^[A-Za-z0-9_]{3,20}$/;

// Digits commonly used in place of letters ("sh1t", "4dm1n").
const LOOKALIKES: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b' };

// A short list of fragments that are never acceptable in a public name, plus names that could
// pass for staff. Matched against the lowercased name with look-alike digits turned into letters
// and underscores and other digits removed.
const BLOCKED = [
  'admin', 'moderator', 'official', 'support', 'staff',
  'fuck', 'shit', 'cunt', 'bitch', 'whore', 'slut', 'dick', 'cock', 'pussy', 'penis', 'vagina',
  'nigg', 'fag', 'retard', 'rape', 'nazi', 'hitler', 'kkk',
];

export type UsernameProblem = 'format' | 'blocked';

export function checkUsername(name: string): UsernameProblem | null {
  if (!FORMAT.test(name)) return 'format';
  const squashed = name
    .toLowerCase()
    .replace(/\d/g, (d) => LOOKALIKES[d] ?? '')
    .replace(/_/g, '');
  if (BLOCKED.some((word) => squashed.includes(word))) return 'blocked';
  return null;
}
