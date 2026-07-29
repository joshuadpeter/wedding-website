import type { Database } from '@/lib/database.types';

type GuestRow = Database['public']['Tables']['guests']['Row'];
type MemberRow = Database['public']['Tables']['guest_members']['Row'];

const MAX_NAMES_SHOWN = 4;

/**
 * Builds the guest name string for the invite.
 *
 * Solo: "Alex Smith"
 * 2 named: "Alex & Jordan"
 * 3 named: "Alex, Jordan & Sam"
 * 4 named: "Alex, Jordan, Sam & Riley"
 * 5+ named: "Alex, Jordan, Sam & 2 others"
 * Mixed (named + unnamed): "Alex Smith & Guest" / "Alex, Jordan & 1 Guest"
 *
 * Pure function (no DB / framework deps) so it can be unit-tested directly.
 */
export function buildGuestNameString(
  guest: Pick<GuestRow, 'first_name' | 'last_name' | 'party_size'>,
  members: Pick<MemberRow, 'first_name'>[]
): string {
  const primaryName = `${guest.first_name} ${guest.last_name}`.trim();

  if (guest.party_size <= 1 && members.length === 0) {
    return primaryName;
  }

  // Collect all names: primary + named members
  const namedMembers = members
    .filter(m => m.first_name?.trim())
    .map(m => m.first_name!.trim());

  const allNames = [guest.first_name, ...namedMembers];
  const totalPartySize = guest.party_size;
  const unnamedCount = Math.max(0, totalPartySize - 1 - namedMembers.length);

  if (allNames.length <= MAX_NAMES_SHOWN && unnamedCount === 0) {
    // All fit: "A, B & C"
    if (allNames.length === 1) return primaryName;
    if (allNames.length === 2) return `${allNames[0]} & ${allNames[1]}`;
    const last = allNames.pop()!;
    return `${allNames.join(', ')} & ${last}`;
  }

  if (allNames.length > MAX_NAMES_SHOWN) {
    // Too many named: "A, B, C & N others"
    const shown = allNames.slice(0, MAX_NAMES_SHOWN - 1);
    const remaining = allNames.length - shown.length + unnamedCount;
    return `${shown.join(', ')} & ${remaining} others`;
  }

  // Has unnamed guests: "Alex Smith & Guest" or "Alex, Jordan & 2 Guests"
  const guestWord = unnamedCount === 1 ? 'Guest' : 'Guests';
  if (allNames.length === 1) {
    return `${primaryName} & ${unnamedCount} ${guestWord}`;
  }
  return `${allNames.join(', ')} & ${unnamedCount} ${guestWord}`;
}
