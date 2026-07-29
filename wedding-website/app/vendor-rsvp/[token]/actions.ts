'use server';

import { createClient } from '@/utils/supabase/server';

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
  const supabase = await createClient();

  const { error } = await supabase
    .from('vendors')
    .update({
      staff_attending: data.staffAttending ?? 0,
      meals_needed: data.mealsNeeded ?? 0,
      dietary_restrictions: data.dietaryRestrictions?.trim() || null,
      arrival_time: data.arrivalTime?.trim() || null,
      phone: data.phone?.trim() || null,
      email: data.email?.trim() || null,
      rsvp_responded: true,
      rsvp_responded_at: new Date().toISOString(),
    })
    .eq('invite_token', token);

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}
