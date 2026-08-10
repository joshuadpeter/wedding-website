'use server';

import { requireAuth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import crypto from 'crypto';
import type { Database } from '@/lib/database.types';

type GuestInsert = Database['public']['Tables']['guests']['Insert'];
type MemberInsert = Database['public']['Tables']['guest_members']['Insert'];

export type GuestActionState = { success?: boolean; error?: string } | null;

export interface MemberInput {
  id?: string;           // Present when editing an existing member
  firstName: string;
  lastName?: string;
  dietaryRestrictions?: string;
  isAttending?: boolean | null; // Admin RSVP override
}

export async function addGuest(prevState: GuestActionState, formData: FormData): Promise<GuestActionState> {
  const { supabase } = await requireAuth();

  const firstName = formData.get('firstName') as string;
  const lastName = formData.get('lastName') as string;
  const partySize = parseInt(formData.get('partySize') as string, 10);
  const email = formData.get('email') as string | null;
  const ceremonyInvited = formData.get('ceremonyInvited') === 'on';
  const printedInvite = formData.get('printedInvite') === 'on';
  const rsvpDeadline = formData.get('rsvpDeadline') as string | null;
  const tag = (formData.get('tag') as string | null)?.trim() || null;
  const membersJson = formData.get('members') as string | null;

  if (!firstName || !lastName || !partySize) {
    return { error: 'First name, last name, and party size are required.' };
  }

  const inviteToken = crypto.randomUUID();

  // Convert date to end-of-day timestamp (23:59:59 UTC)
  let tokenExpiresAt: string | null = null;
  if (rsvpDeadline) {
    const deadline = new Date(rsvpDeadline + 'T23:59:59Z');
    if (!isNaN(deadline.getTime())) {
      tokenExpiresAt = deadline.toISOString();
    }
  }

  const guestData: GuestInsert = {
    first_name: firstName,
    last_name: lastName,
    party_size: partySize,
    email: email || null,
    invite_token: inviteToken,
    rsvp_status: 'pending',
    ceremony_invited: ceremonyInvited,
    printed_invite: printedInvite,
    tag,
    token_expires_at: tokenExpiresAt,
  };

  const { data: insertedGuest, error } = await supabase
    .from('guests')
    .insert(guestData)
    .select('id')
    .single();

  if (error || !insertedGuest) {
    return { error: error?.message || 'Failed to add guest.' };
  }

  // Insert named party members (if any provided)
  if (membersJson) {
    try {
      const members: MemberInput[] = JSON.parse(membersJson);
      const validMembers = members.filter(m => m.firstName.trim());
      if (validMembers.length > 0) {
        const memberRows: MemberInsert[] = validMembers.map((m, i) => ({
          guest_id: insertedGuest.id,
          first_name: m.firstName.trim(),
          last_name: m.lastName?.trim() || null,
          dietary_restrictions: m.dietaryRestrictions?.trim() || null,
          sort_order: i,
        }));
        const { error: memberError } = await supabase
          .from('guest_members')
          .insert(memberRows);
        if (memberError) {
          console.error('Error inserting members:', memberError);
        }
      }
    } catch (e) {
      console.error('Error parsing members JSON:', e);
    }
  }

  revalidatePath('/admin', 'layout');
  return { success: true };
}

export async function updateGuest(
  guestId: string,
  data: {
    firstName: string;
    lastName: string;
    email?: string;
    partySize: number;
    ceremonyInvited: boolean;
    attendingCeremony?: boolean;
    printedInvite?: boolean;
    tag?: string;
    rsvpDeadline?: string;
    rsvpStatus?: 'pending' | 'attending' | 'declined';
    members: MemberInput[];
  }
): Promise<GuestActionState> {
  const { supabase } = await requireAuth();

  // Convert date to end-of-day timestamp
  let tokenExpiresAt: string | null | undefined = undefined;
  if (data.rsvpDeadline) {
    const deadline = new Date(data.rsvpDeadline + 'T23:59:59Z');
    if (!isNaN(deadline.getTime())) {
      tokenExpiresAt = deadline.toISOString();
    }
  } else {
    tokenExpiresAt = null; // Clear deadline if removed
  }

  // Build guest update payload
  const guestUpdate: Record<string, unknown> = {
    first_name: data.firstName,
    last_name: data.lastName,
    email: data.email || null,
    party_size: data.partySize,
    ceremony_invited: data.ceremonyInvited,
    // Only meaningful for ceremony-invited guests; cleared otherwise.
    attending_ceremony: data.ceremonyInvited ? (data.attendingCeremony ?? true) : null,
    printed_invite: data.printedInvite ?? false,
    tag: data.tag?.trim() || null,
  };
  if (tokenExpiresAt !== undefined) {
    guestUpdate.token_expires_at = tokenExpiresAt;
  }
  // Admin RSVP override
  if (data.rsvpStatus) {
    guestUpdate.rsvp_status = data.rsvpStatus;
    // Compute attending_count from members
    if (data.rsvpStatus === 'attending') {
      const attendingMembers = data.members.filter(m => m.isAttending === true).length;
      guestUpdate.attending_count = attendingMembers + 1; // +1 for primary guest
    } else {
      guestUpdate.attending_count = 0;
    }
  }

  const { error: guestError } = await supabase
    .from('guests')
    .update(guestUpdate)
    .eq('id', guestId);

  if (guestError) {
    return { error: guestError.message };
  }

  // Reconcile members: upsert existing (by id), insert new, soft-delete removed
  const submittedIds = data.members.filter(m => m.id).map(m => m.id as string);

  // Soft-delete members not in the updated list (mark is_active = false)
  if (submittedIds.length > 0) {
    await supabase
      .from('guest_members')
      .update({ is_active: false })
      .eq('guest_id', guestId)
      .not('id', 'in', `(${submittedIds.join(',')})`);
  } else {
    // No members kept — soft-delete all
    await supabase
      .from('guest_members')
      .update({ is_active: false })
      .eq('guest_id', guestId);
  }

  // Upsert each member (also reactivates any previously soft-deleted)
  const validMembers = data.members.filter(m => m.firstName.trim());
  for (let i = 0; i < validMembers.length; i++) {
    const m = validMembers[i];
    if (m.id) {
      // Update existing — also reactivate if previously soft-deleted
      await supabase
        .from('guest_members')
        .update({
          first_name: m.firstName.trim(),
          last_name: m.lastName?.trim() || null,
          dietary_restrictions: m.dietaryRestrictions?.trim() || null,
          sort_order: i,
          is_active: true,
          ...(m.isAttending !== undefined && { is_attending: m.isAttending }),
        })
        .eq('id', m.id);
    } else {
      // Insert new
      await supabase
        .from('guest_members')
        .insert({
          guest_id: guestId,
          first_name: m.firstName.trim(),
          last_name: m.lastName?.trim() || null,
          dietary_restrictions: m.dietaryRestrictions?.trim() || null,
          sort_order: i,
          is_active: true,
          ...(m.isAttending !== undefined && { is_attending: m.isAttending }),
        });
    }
  }

  revalidatePath('/admin', 'layout');
  return { success: true };
}

/**
 * Marks an invite as sent, or clears it.
 *
 * Stored as a timestamp rather than a flag — it costs nothing and means the
 * guest list can show *when*, which is what you actually want when chasing a
 * reply. `invite_sent_at` has existed in the schema since the start; this is
 * the first thing to write to it.
 */
export async function setInviteSent(id: string, sent: boolean): Promise<GuestActionState> {
  const { supabase } = await requireAuth();
  const { error } = await supabase
    .from('guests')
    .update({ invite_sent_at: sent ? new Date().toISOString() : null })
    .eq('id', id);
  if (error) {
    return { error: `Failed to update invite status: ${error.message}` };
  }
  revalidatePath('/admin', 'layout');
  return { success: true };
}

export async function deleteGuest(id: string): Promise<GuestActionState> {
  const { supabase } = await requireAuth();
  const { error } = await supabase.from('guests').delete().eq('id', id);
  if (error) {
    return { error: `Failed to delete guest: ${error.message}` };
  }
  revalidatePath('/admin', 'layout');
  return { success: true };
}

export async function importGuests(guestsToImport: {
  firstName: string;
  lastName: string;
  partySize: number;
  email?: string;
  ceremonyInvited?: boolean;
  printedInvite?: boolean;
  tag?: string;
  rsvpDeadline?: string;
  table?: string;
  members?: { firstName: string; lastName: string }[];
}[]) {
  const { supabase } = await requireAuth();

  let importedCount = 0;
  const errors: string[] = [];

  // Seating (Phase 8): resolve a table name to its id, creating it on first use.
  // Cached across the import so repeated names reuse one table. Best-effort — if
  // the seating tables don't exist yet, seating is skipped and guests still import.
  const tableCache = new Map<string, string>();
  {
    const { data: existing } = await supabase.from('seating_tables').select('id, name');
    for (const t of existing || []) tableCache.set(t.name.trim().toLowerCase(), t.id);
  }
  const resolveTableId = async (rawName: string): Promise<string | null> => {
    const name = rawName.trim();
    if (!name) return null;
    const cached = tableCache.get(name.toLowerCase());
    if (cached) return cached;
    const { data, error } = await supabase
      .from('seating_tables')
      .insert({ name })
      .select('id')
      .single();
    if (error || !data) return null;
    tableCache.set(name.toLowerCase(), data.id);
    return data.id;
  };

  for (const g of guestsToImport) {
    // Convert rsvp deadline to end-of-day timestamp
    let tokenExpiresAt: string | null = null;
    if (g.rsvpDeadline) {
      const d = new Date(g.rsvpDeadline + 'T23:59:59Z');
      if (!isNaN(d.getTime())) tokenExpiresAt = d.toISOString();
    }

    const guestData: GuestInsert = {
      first_name: g.firstName,
      last_name: g.lastName,
      party_size: g.partySize || 1,
      email: g.email || null,
      invite_token: crypto.randomUUID(),
      rsvp_status: 'pending' as const,
      ceremony_invited: g.ceremonyInvited ?? false,
      printed_invite: g.printedInvite ?? false,
      tag: g.tag?.trim() || null,
      token_expires_at: tokenExpiresAt,
    };

    const { data: inserted, error: guestError } = await supabase
      .from('guests')
      .insert(guestData)
      .select('id')
      .single();

    if (guestError || !inserted) {
      errors.push(`${g.firstName} ${g.lastName}: ${guestError?.message ?? 'insert failed'}`);
      continue;
    }

    importedCount++;

    // Insert named party members
    let insertedMemberIds: string[] = [];
    const validMembers = (g.members ?? []).filter(m => m.firstName.trim());
    if (validMembers.length > 0) {
      const memberRows: MemberInsert[] = validMembers.map((m, i) => ({
        guest_id: inserted.id,
        first_name: m.firstName.trim(),
        last_name: m.lastName?.trim() || null,
        sort_order: i,
        is_active: true,
      }));
      const { data: memberData, error: memberError } = await supabase
        .from('guest_members')
        .insert(memberRows)
        .select('id');
      if (memberError) {
        errors.push(`${g.firstName} ${g.lastName} members: ${memberError.message}`);
      } else {
        insertedMemberIds = (memberData || []).map(m => m.id);
      }
    }

    // Seat the whole party at the named table (capacity not enforced on import —
    // fine-tune splits later on the board).
    if (g.table?.trim()) {
      const tableId = await resolveTableId(g.table);
      if (!tableId) {
        errors.push(`${g.firstName} ${g.lastName}: could not assign table "${g.table.trim()}".`);
      } else {
        const seatRows = [
          { table_id: tableId, guest_id: inserted.id },
          ...insertedMemberIds.map(id => ({ table_id: tableId, guest_member_id: id })),
        ];
        const { error: seatError } = await supabase.from('seat_assignments').insert(seatRows);
        if (seatError) errors.push(`${g.firstName} ${g.lastName} seating: ${seatError.message}`);
      }
    }
  }

  revalidatePath('/admin', 'layout');

  if (errors.length > 0) {
    return {
      success: importedCount > 0,
      importedCount,
      error: `${importedCount} imported. Errors:\n${errors.join('\n')}`,
    };
  }

  return { success: true, importedCount };
}
