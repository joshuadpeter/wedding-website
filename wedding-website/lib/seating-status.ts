/**
 * RSVP status used by the seating board to flag who may not attend.
 *
 * Pure helpers (no DB / framework deps) so the seating board's status logic can
 * be unit-tested directly. Used by `app/admin/seating/page.tsx`.
 */

export type RsvpStatus = 'attending' | 'pending' | 'declined';

/**
 * Effective seating status for a primary guest, derived from their RSVP status.
 * Anything that isn't 'attending' or 'declined' (incl. 'pending' or an unknown
 * value) is treated as not-yet-responded.
 */
export function guestSeatingStatus(rsvpStatus: string | null | undefined): RsvpStatus {
  if (rsvpStatus === 'attending') return 'attending';
  if (rsvpStatus === 'declined') return 'declined';
  return 'pending';
}

/**
 * Effective seating status for a party member. A member inherits the party's
 * fate: if the primary guest declined or hasn't responded, so has the member.
 * Only when the primary is attending does the member's own `is_attending`
 * decide (true → attending, false → not attending, null → no response yet).
 */
export function memberSeatingStatus(
  guestStatus: RsvpStatus,
  isAttending: boolean | null | undefined,
): RsvpStatus {
  if (guestStatus === 'declined') return 'declined';
  if (guestStatus === 'pending') return 'pending';
  if (isAttending === true) return 'attending';
  if (isAttending === false) return 'declined';
  return 'pending';
}
