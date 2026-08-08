import type { Database } from '@/lib/database.types';

type GuestRow = Database['public']['Tables']['guests']['Row'];
type MemberRow = Database['public']['Tables']['guest_members']['Row'];

/**
 * Builds the guest name string for the front of the invite: the main guest's
 * full name, then "+N" for the rest of their party. A married couple — two
 * people whose recorded surnames match — is the one exception, printed as a
 * pair with the shared surname at the end.
 *
 * Solo:             "Alex Smith"
 * Married couple:   "John & Jane Smith"      (surnames match)
 * Couple + others:  "John & Jane Smith +2"
 * Anyone else:      "Alex Smith +1", "Alex Smith +3", …
 *
 * Pure function (no DB / framework deps) so it can be unit-tested directly.
 */
export function buildGuestNameString(
  guest: Pick<GuestRow, 'first_name' | 'last_name' | 'party_size'>,
  members: Pick<MemberRow, 'first_name' | 'last_name'>[]
): string {
  const primaryFullName = `${guest.first_name} ${guest.last_name}`.trim();

  // People we actually know by name: primary + named members (blanks ignored).
  const namedMembers = members
    .filter(m => m.first_name?.trim())
    .map(m => ({ first: m.first_name!.trim(), last: m.last_name?.trim() || '' }));
  const known = [
    { first: guest.first_name, last: guest.last_name?.trim() || '' },
    ...namedMembers,
  ];

  // Guard against inconsistent data where named members exceed party_size.
  const totalPeople = Math.max(guest.party_size, known.length);

  // Effectively one person → full name.
  if (totalPeople <= 1) return primaryFullName;

  // A couple sharing a surname reads as one household, so both first names are
  // printed with the surname once at the end: "John & Jane Smith". That is the
  // only case where two people are named — anyone else (a different surname, a
  // surname we never recorded, an unnamed plus-one) is counted in "+N" instead,
  // because "John Smith & Jane Doe" overruns the line and printing one person's
  // surname across two names would be wrong.
  const [first, second] = known;
  const asCouple = second !== undefined && sharesSurname(first.last, second.last);

  const namesStr = asCouple
    ? `${first.first} & ${second.first} ${first.last}`
    : primaryFullName;
  const overflow = totalPeople - (asCouple ? 2 : 1);

  return overflow > 0 ? `${namesStr} +${overflow}` : namesStr;
}

/** Two surnames count as shared only when both are present and equal. */
function sharesSurname(a: string, b: string): boolean {
  return a !== '' && a.toLowerCase() === b.toLowerCase();
}
