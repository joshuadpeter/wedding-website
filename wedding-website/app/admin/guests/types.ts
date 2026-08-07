import type { Database } from '@/lib/database.types';

/** Shared types for the guest-management screen and its sub-components. */

export type GuestRow = Database['public']['Tables']['guests']['Row'];
export type MemberRow = Database['public']['Tables']['guest_members']['Row'];

export type GuestWithMembers = GuestRow & { guest_members: MemberRow[] };

export type SeatTable = { id: string; name: string; capacity: number };

/** Assign/unassign a person to a table. Shared with the edit modal. */
export type SeatAssignFn = (
  personType: 'guest' | 'member',
  personId: string,
  tableId: string | null,
) => void;
