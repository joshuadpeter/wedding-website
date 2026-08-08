'use server';

import { supabaseAdmin } from '@/lib/supabase';
import { revalidatePath } from 'next/cache';

export type RSVPActionState = { success: boolean; error?: string; message?: string; rsvpStatus?: 'attending' | 'declined' } | null;

interface MemberRSVPInput {
  id?: string;           // Existing member DB id
  firstName: string;
  lastName?: string;
  isAttending: boolean;
}

export async function submitRSVP(prevState: RSVPActionState, formData: FormData): Promise<RSVPActionState> {
  try {
    const token = formData.get('token') as string;
    const rsvpStatus = formData.get('rsvpStatus') as 'attending' | 'declined';
    const membersJson = formData.get('membersData') as string | null;
    const message = ((formData.get('message') as string) || '').slice(0, 2000);

    if (!token) {
      return { success: false, error: 'Invalid token.' };
    }

    if (!rsvpStatus) {
      return { success: false, error: 'Please select whether you are attending.' };
    }

    // Verify token exists and is valid (deactivated tokens cannot submit)
    const { data: guest, error: fetchError } = await supabaseAdmin
      .from('guests')
      .select('*')
      .eq('invite_token', token)
      .eq('is_active', true)
      .single();

    if (fetchError || !guest) {
      return { success: false, error: 'Invitation not found or expired.' };
    }

    // Check RSVP expiry — block late "attending" RSVPs, but allow declining
    if (guest.token_expires_at) {
      const expired = new Date(guest.token_expires_at) < new Date();
      if (expired && rsvpStatus === 'attending') {
        return {
          success: false,
          error: 'The RSVP deadline has passed. You can no longer accept this invitation. Please contact the couple directly.'
        };
      }
    }

    // ── Handle member RSVPs ──────────────────────────────────
    let attendingCount = 1; // Default: just the primary guest

    if (rsvpStatus === 'declined') {
      // Auto-decline all active party members
      await supabaseAdmin
        .from('guest_members')
        .update({ is_attending: false })
        .eq('guest_id', guest.id)
        .eq('is_active', true);
      attendingCount = 0;
    } else if (membersJson) {
      try {
        const parsed: unknown = JSON.parse(membersJson);

        // membersJson is client-controlled — validate shape and bound its size to the
        // party allowance (the form only ever renders party_size - 1 member slots).
        const members: MemberRSVPInput[] = (Array.isArray(parsed) ? parsed : [])
          .filter((m): m is MemberRSVPInput =>
            !!m && typeof m === 'object' &&
            (m.id === undefined || typeof m.id === 'string') &&
            typeof m.firstName === 'string' &&
            (m.lastName === undefined || typeof m.lastName === 'string') &&
            // Requiring a real boolean also drops any member the client sent as
            // null (unanswered). That is the outcome we want: they are neither
            // counted nor written, leaving their existing row untouched. The
            // form blocks submission before that can happen — this is the
            // backstop, not the mechanism.
            typeof m.isAttending === 'boolean'
          )
          .slice(0, Math.max((guest.party_size || 1) - 1, 0));

        // Compute attending count from FORM DATA (includes checked blank slots
        // that may not get a DB record because no name was provided), capped at party_size
        const checkedCount = members.filter(m => m.isAttending).length;
        attendingCount = Math.min(1 + checkedCount, guest.party_size || 1);

        // Bound inserts by the slots actually free in the party — otherwise repeated
        // submissions with fresh names could accumulate rows past the allowance.
        const { data: existingMembers } = await supabaseAdmin
          .from('guest_members')
          .select('id, added_by_guest')
          .eq('guest_id', guest.id)
          .eq('is_active', true);
        // Names the guest entered themselves stay theirs to correct. Read from
        // the database, never from the payload — otherwise a token holder could
        // claim any member was theirs and rename people the couple named.
        const guestOwned = new Set(
          (existingMembers || []).filter(m => m.added_by_guest).map(m => m.id),
        );
        let freeSlots = Math.max((guest.party_size || 1) - 1 - (existingMembers?.length || 0), 0);

        for (const m of members) {
          if (m.id) {
            // Update existing named member — scoped to this guest's party so a token
            // holder can never mutate members belonging to other invitations
            await supabaseAdmin
              .from('guest_members')
              // A blank name never overwrites a good one — the form requires a
              // name, so an empty string here means a malformed payload, not an
              // intent to erase.
              .update(guestOwned.has(m.id) && m.firstName.trim()
                ? {
                    is_attending: m.isAttending,
                    first_name: m.firstName.trim().slice(0, 100),
                    last_name: m.lastName?.trim().slice(0, 100) || null,
                  }
                : { is_attending: m.isAttending })
              .eq('id', m.id)
              .eq('guest_id', guest.id);
          } else if (m.firstName.trim() && freeSlots > 0) {
            // Insert a new member (blank slot guest filled in)
            freeSlots -= 1;
            await supabaseAdmin
              .from('guest_members')
              .insert({
                guest_id: guest.id,
                first_name: m.firstName.trim().slice(0, 100),
                last_name: m.lastName?.trim().slice(0, 100) || null,
                is_attending: m.isAttending,
                // Marks it editable next time they come back.
                added_by_guest: true,
              });
          }
          // Blank slot with no name + checked: still counted in attendingCount above,
          // but no DB record created (unnamed guest)
        }
      } catch (e) {
        console.error('Error parsing members data:', e);
      }
    } else {
      // No members data at all (legacy RSVP or solo guest) —
      // default attending count to party_size (all attending)
      attendingCount = guest.party_size;
    }

    // Ceremony attendance (whole party). Only meaningful for ceremony-invited
    // guests who are attending; otherwise cleared so stats stay accurate.
    const attendingCeremony =
      rsvpStatus === 'attending' && guest.ceremony_invited
        ? formData.get('attendingCeremony') !== 'no'
        : null;

    // Update primary guest RSVP status
    const { error: updateError } = await supabaseAdmin
      .from('guests')
      .update({
        rsvp_status: rsvpStatus,
        attending_count: rsvpStatus === 'attending' ? attendingCount : 0,
        attending_ceremony: attendingCeremony,
        message: message,
        rsvp_responded_at: new Date().toISOString(),
      })
      .eq('id', guest.id);

    if (updateError) {
      console.error('RSVP update error:', updateError);
      return { success: false, error: 'Failed to submit RSVP. Please try again later.' };
    }

    revalidatePath(`/rsvp/${token}`);
    revalidatePath('/admin', 'layout');
    return { success: true, message: 'RSVP submitted successfully!', rsvpStatus };

  } catch (error) {
    console.error('RSVP submission error:', error);
    return { success: false, error: 'An unexpected error occurred.' };
  }
}
