'use server';

import { supabaseAdmin } from '@/lib/supabase';

const MAX_TEXT_LENGTH = 1000;
const MAX_COUNT = 500;

function clampText(value: string | undefined): string | null {
  const trimmed = value?.trim() || '';
  if (!trimmed) return null;
  return trimmed.slice(0, MAX_TEXT_LENGTH);
}

function clampCount(value: number | undefined): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(Math.trunc(value as number), 0), MAX_COUNT);
}

export async function submitVendorRSVP(
  token: string,
  data: {
    staffAttending?: number;
    mealsNeeded?: number;
    dietaryRestrictions?: string;
    arrivalTime?: string;
    phone?: string;
    email?: string;
  }
) {
  if (!token || typeof token !== 'string') {
    return { error: 'Invalid link. Please use the link you were sent.' };
  }

  // Public, unauthenticated flow — service-role client scoped strictly by the
  // unguessable invite token, mirroring the guest RSVP flow. Validate the token
  // resolves to a vendor before writing.
  const { data: vendor, error: fetchError } = await supabaseAdmin
    .from('vendors')
    .select('id')
    .eq('invite_token', token)
    .single();

  if (fetchError || !vendor) {
    return { error: 'Invalid link. Please use the link you were sent.' };
  }

  const { data: updated, error } = await supabaseAdmin
    .from('vendors')
    .update({
      staff_attending: clampCount(data.staffAttending),
      meals_needed: clampCount(data.mealsNeeded),
      dietary_restrictions: clampText(data.dietaryRestrictions),
      arrival_time: clampText(data.arrivalTime),
      phone: clampText(data.phone),
      email: clampText(data.email),
      rsvp_responded: true,
      rsvp_responded_at: new Date().toISOString(),
    })
    .eq('id', vendor.id)
    .select('id');

  if (error) {
    return { error: error.message };
  }
  if (!updated || updated.length === 0) {
    return { error: 'Could not save your details. Please try again.' };
  }

  return { success: true };
}
