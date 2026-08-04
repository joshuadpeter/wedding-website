import type { Database } from '@/lib/database.types';

type GuestRow = Database['public']['Tables']['guests']['Row'];
type MemberRow = Database['public']['Tables']['guest_members']['Row'];

/**
 * Builds the guest name string for the invite: the main guest + second guest's
 * first names, then "+N" for everyone else in the party.
 *
 * Solo:             "Alex Smith"
 * 2 people:         "Alex & Jordan"
 * 3+ people:        "Alex & Jordan +1", "Alex & Jordan +2", …
 * Only one known:   "Alex +3"  (rest unnamed)
 *
 * Pure function (no DB / framework deps) so it can be unit-tested directly.
 */
export function buildGuestNameString(
  guest: Pick<GuestRow, 'first_name' | 'last_name' | 'party_size'>,
  members: Pick<MemberRow, 'first_name'>[]
): string {
  const primaryFullName = `${guest.first_name} ${guest.last_name}`.trim();

  // First names we actually know: primary + named members (blanks ignored).
  const namedMembers = members
    .filter(m => m.first_name?.trim())
    .map(m => m.first_name!.trim());
  const allNames = [guest.first_name, ...namedMembers];

  // Guard against inconsistent data where named members exceed party_size.
  const totalPeople = Math.max(guest.party_size, allNames.length);

  // Effectively one person → full name.
  if (totalPeople <= 1) return primaryFullName;

  // Show up to two first names, then "+N" for the rest of the party.
  const shown = allNames.slice(0, 2);
  const namesStr = shown.length === 2 ? `${shown[0]} & ${shown[1]}` : shown[0];
  const overflow = totalPeople - shown.length;

  return overflow > 0 ? `${namesStr} +${overflow}` : namesStr;
}
