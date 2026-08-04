'use server';

import { requireAuth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import crypto from 'crypto';
import type { Database } from '@/lib/database.types';

type VendorInsert = Database['public']['Tables']['vendors']['Insert'];

export type VendorActionState = { success?: boolean; error?: string } | null;


export async function addVendor(
  prevState: VendorActionState,
  formData: FormData
): Promise<VendorActionState> {
  const { supabase } = await requireAuth();

  const companyName = formData.get('companyName') as string;
  const contactName = formData.get('contactName') as string;
  const role = formData.get('role') as string;
  const customRole = formData.get('customRole') as string;
  const email = formData.get('email') as string | null;
  const phone = formData.get('phone') as string | null;
  const notes = formData.get('notes') as string | null;
  const fieldOverridesJson = formData.get('fieldOverrides') as string | null;

  if (!companyName || !contactName || !role) {
    return { error: 'Company name, contact name, and role are required.' };
  }

  const finalRole = role === 'Other' && customRole ? customRole.trim() : role;

  let fieldOverrides: Record<string, boolean> | null = null;
  if (fieldOverridesJson) {
    try {
      fieldOverrides = JSON.parse(fieldOverridesJson);
    } catch { /* ignore */ }
  }

  const vendorData: VendorInsert = {
    invite_token: crypto.randomUUID(),
    company_name: companyName.trim(),
    contact_name: contactName.trim(),
    role: finalRole,
    email: email?.trim() || null,
    phone: phone?.trim() || null,
    notes: notes?.trim() || null,
    field_overrides: fieldOverrides,
  };

  const { error } = await supabase.from('vendors').insert(vendorData);

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/admin', 'layout');
  return { success: true };
}

export async function updateVendor(
  vendorId: string,
  data: {
    companyName: string;
    contactName: string;
    role: string;
    email?: string;
    phone?: string;
    notes?: string;
    staffAttending?: number;
    mealsNeeded?: number;
    dietaryRestrictions?: string;
    arrivalTime?: string;
    fieldOverrides?: Record<string, boolean> | null;
    rsvpResponded?: boolean;
  }
): Promise<VendorActionState> {
  const { supabase } = await requireAuth();

  const updatePayload: Database['public']['Tables']['vendors']['Update'] = {
    company_name: data.companyName.trim(),
    contact_name: data.contactName.trim(),
    role: data.role,
    email: data.email?.trim() || null,
    phone: data.phone?.trim() || null,
    notes: data.notes?.trim() || null,
    staff_attending: data.staffAttending ?? 0,
    meals_needed: data.mealsNeeded ?? 0,
    dietary_restrictions: data.dietaryRestrictions?.trim() || null,
    arrival_time: data.arrivalTime?.trim() || null,
    field_overrides: data.fieldOverrides ?? null,
  };

  // Admin can flip the response status. Clearing it removes the timestamp;
  // marking it responded keeps the original response time if there was one,
  // otherwise stamps now.
  if (typeof data.rsvpResponded === 'boolean') {
    updatePayload.rsvp_responded = data.rsvpResponded;
    if (!data.rsvpResponded) {
      updatePayload.rsvp_responded_at = null;
    } else {
      const { data: current } = await supabase
        .from('vendors')
        .select('rsvp_responded_at')
        .eq('id', vendorId)
        .single();
      if (!current?.rsvp_responded_at) {
        updatePayload.rsvp_responded_at = new Date().toISOString();
      }
    }
  }

  const { error } = await supabase
    .from('vendors')
    .update(updatePayload)
    .eq('id', vendorId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/admin', 'layout');
  return { success: true };
}

export async function deleteVendor(id: string): Promise<VendorActionState> {
  const { supabase } = await requireAuth();
  const { error } = await supabase.from('vendors').delete().eq('id', id);
  if (error) {
    return { error: `Failed to delete vendor: ${error.message}` };
  }
  revalidatePath('/admin', 'layout');
  return { success: true };
}
