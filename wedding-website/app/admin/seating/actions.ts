'use server';

import { requireAuth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { safeHttpsUrl } from '@/lib/safe-url';
import { VENUE_PAGE_SECTION, ownStorageUrl, type VenuePageSettings } from '@/lib/venue-page';

export type SeatingActionState = { success?: boolean; error?: string } | null;
export type SeatingTable = { id: string; name: string; capacity: number };
export type CreateTableResult = { table?: SeatingTable; error?: string };

export type PersonType = 'guest' | 'member';
const colFor = (t: PersonType) => (t === 'guest' ? 'guest_id' : 'guest_member_id');

/* ── Tables ──────────────────────────────────────────────── */

export async function createTable(name: string, capacity: number): Promise<CreateTableResult> {
  const { supabase } = await requireAuth();
  const trimmed = name.trim();
  if (!trimmed) return { error: 'Table name is required.' };
  const cap = Number.isFinite(capacity) && capacity > 0 ? Math.floor(capacity) : 8;

  const { data, error } = await supabase
    .from('seating_tables')
    .insert({ name: trimmed, capacity: cap })
    .select('id, name, capacity')
    .single();
  if (error) return { error: error.message };
  revalidatePath('/admin', 'layout');
  return { table: data };
}

export async function updateTable(id: string, name: string, capacity: number): Promise<SeatingActionState> {
  const { supabase } = await requireAuth();
  const trimmed = name.trim();
  if (!trimmed) return { error: 'Table name is required.' };
  const cap = Number.isFinite(capacity) && capacity > 0 ? Math.floor(capacity) : 8;

  const { error } = await supabase
    .from('seating_tables')
    .update({ name: trimmed, capacity: cap })
    .eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/admin', 'layout');
  return { success: true };
}

/** Persist a new table display order: sort_order = position in `orderedIds`. */
export async function reorderTables(orderedIds: string[]): Promise<SeatingActionState> {
  const { supabase } = await requireAuth();
  for (let i = 0; i < orderedIds.length; i++) {
    const { error } = await supabase
      .from('seating_tables')
      .update({ sort_order: i })
      .eq('id', orderedIds[i]);
    if (error) return { error: error.message };
  }
  revalidatePath('/admin', 'layout');
  return { success: true };
}

export async function deleteTable(id: string): Promise<SeatingActionState> {
  const { supabase } = await requireAuth();
  // seat_assignments cascade-delete via FK.
  const { error } = await supabase.from('seating_tables').delete().eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/admin', 'layout');
  return { success: true };
}

/* ── Assignments ─────────────────────────────────────────── */

export async function assignSeat(
  personType: PersonType,
  personId: string,
  tableId: string,
): Promise<SeatingActionState> {
  const { supabase } = await requireAuth();
  const col = colFor(personType);

  // Already seated at this table? No-op.
  const { data: existing } = await supabase
    .from('seat_assignments')
    .select('table_id')
    .eq(col, personId)
    .maybeSingle();
  if (existing?.table_id === tableId) return { success: true };

  // Capacity check on the target table.
  const { data: table } = await supabase
    .from('seating_tables')
    .select('capacity')
    .eq('id', tableId)
    .single();
  if (!table) return { error: 'Table not found.' };

  const { count } = await supabase
    .from('seat_assignments')
    .select('id', { count: 'exact', head: true })
    .eq('table_id', tableId);
  if ((count ?? 0) >= table.capacity) {
    return { error: `That table is full (${table.capacity} seats).` };
  }

  // Move: remove any existing assignment for this person, then insert.
  await supabase.from('seat_assignments').delete().eq(col, personId);
  const { error } = await supabase
    .from('seat_assignments')
    .insert({ table_id: tableId, [col]: personId });
  if (error) return { error: error.message };

  revalidatePath('/admin', 'layout');
  return { success: true };
}

/** Toggle whether guests can see their table on the RSVP confirmation page. */
export async function setSeatingVisibility(visible: boolean): Promise<SeatingActionState> {
  const { supabase } = await requireAuth();
  const { error } = await supabase
    .from('wedding_info')
    .upsert(
      {
        section: 'seating_visible',
        title: 'Seating Visible To Guests',
        content: visible ? 'true' : 'false',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'section' },
    );
  if (error) return { error: error.message };
  revalidatePath('/admin', 'layout');
  revalidatePath('/', 'layout'); // RSVP pages read this setting
  return { success: true };
}

export async function unassignSeat(personType: PersonType, personId: string): Promise<SeatingActionState> {
  const { supabase } = await requireAuth();
  const { error } = await supabase.from('seat_assignments').delete().eq(colFor(personType), personId);
  if (error) return { error: error.message };
  revalidatePath('/admin', 'layout');
  return { success: true };
}

/* ── Venue QR page (/seating) ────────────────────────────── */

export async function saveVenuePage(settings: VenuePageSettings): Promise<SeatingActionState> {
  const { supabase } = await requireAuth();
  let content: VenuePageSettings;
  try {
    const layoutUrl = settings.layoutUrl.trim();
    if (layoutUrl && !ownStorageUrl(layoutUrl)) throw new Error('Upload the room layout picture here rather than linking to it.');
    const photosUrl = settings.photosUrl.trim();
    if (photosUrl && !safeHttpsUrl(photosUrl)) throw new Error('The photo link must be a full https:// link.');
    content = {
      layoutUrl,
      photosUrl,
      photosMessage: settings.photosMessage.trim().slice(0, 300),
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
  const { error } = await supabase
    .from('wedding_info')
    .upsert(
      {
        section: VENUE_PAGE_SECTION,
        title: 'Venue Page',
        content: JSON.stringify(content),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'section' },
    );
  if (error) return { error: error.message };
  revalidatePath('/admin', 'layout');
  revalidatePath('/seating');
  return { success: true };
}
