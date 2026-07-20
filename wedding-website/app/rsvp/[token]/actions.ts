'use server';

import { supabaseAdmin } from '@/lib/supabase';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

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
    const message = formData.get('message') as string || '';

    if (!token) {
      return { success: false, error: 'Invalid token.' };
    }

    if (!rsvpStatus) {
      return { success: false, error: 'Please select whether you are attending.' };
    }

    // Verify token exists and is valid
    const { data: guest, error: fetchError } = await supabaseAdmin
      .from('guests')
      .select('*')
      .eq('invite_token', token)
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
        const members: MemberRSVPInput[] = JSON.parse(membersJson);

        // Compute attending count from FORM DATA (includes checked blank slots
        // that may not get a DB record because no name was provided)
        const checkedCount = members.filter(m => m.isAttending).length;
        attendingCount = 1 + checkedCount; // +1 for primary guest

        for (const m of members) {
          if (m.id) {
            // Update existing named member
            await supabaseAdmin
              .from('guest_members')
              .update({ is_attending: m.isAttending })
              .eq('id', m.id);
          } else if (m.firstName.trim()) {
            // Insert a new member (blank slot guest filled in)
            await supabaseAdmin
              .from('guest_members')
              .insert({
                guest_id: guest.id,
                first_name: m.firstName.trim(),
                last_name: m.lastName?.trim() || null,
                is_attending: m.isAttending,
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

    // Update primary guest RSVP status
    const { error: updateError } = await supabaseAdmin
      .from('guests')
      .update({
        rsvp_status: rsvpStatus,
        attending_count: rsvpStatus === 'attending' ? attendingCount : 0,
        message: message,
        rsvp_responded_at: new Date().toISOString(),
      })
      .eq('id', guest.id);

    if (updateError) {
      console.error('RSVP update error:', updateError);
      return { success: false, error: 'Failed to submit RSVP. Please try again later.' };
    }

    // Persist token in a cookie so the landing page shows personalised content
    // even when the guest navigates without ?t= in the URL (e.g. on mobile)
    const cookieStore = await cookies();
    cookieStore.set('guest_token', token, {
      httpOnly: false,           // readable client-side for debugging
      secure: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 180, // 180 days
      path: '/',
    });

    revalidatePath(`/rsvp/${token}`);
    revalidatePath('/admin', 'layout');
    return { success: true, message: 'RSVP submitted successfully!', rsvpStatus };

  } catch (error) {
    console.error('RSVP submission error:', error);
    return { success: false, error: 'An unexpected error occurred.' };
  }
}
