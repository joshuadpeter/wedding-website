/**
 * Type sizing for the generated social share card.
 *
 * Satori has no auto-shrink and the card is a fixed 1200x630, so a long name
 * would simply run off the edge. Kept out of the image route so the rule can be
 * unit-tested — it's the part most likely to break for a couple whose names
 * aren't the length ours happen to be.
 */

/** Longest name length → font size, in px, for the two hero names. */
const NAME_STEPS: readonly { maxLength: number; fontSize: number }[] = [
  { maxLength: 12, fontSize: 84 },
  { maxLength: 18, fontSize: 68 },
  { maxLength: 26, fontSize: 52 },
];

/** Used once both names are longer than every step above. */
const SMALLEST_NAME_SIZE = 42;

export function nameFontSize(partner1: string, partner2: string): number {
  const longest = Math.max(partner1.length, partner2.length);
  return NAME_STEPS.find(s => longest <= s.maxLength)?.fontSize ?? SMALLEST_NAME_SIZE;
}
