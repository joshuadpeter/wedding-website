import { createClient } from '@/utils/supabase/server';
import GuestManager from './GuestManager';
import styles from './guests.module.css';

export default async function GuestsPage() {
  const supabase = await createClient();
  
  // Fetch guests with their party members, sorted by created date
  // Falls back to guests-only if guest_members table doesn't exist yet
  let { data: guests, error } = await supabase
    .from('guests')
    .select('*, guest_members(*)')
    .order('created_at', { ascending: false });

  if (error) {
    // Fallback: fetch without members (table may not exist yet in Supabase)
    const fallback = await supabase
      .from('guests')
      .select('*')
      .order('created_at', { ascending: false });
    if (fallback.error) {
      return <div>Error loading guests: {fallback.error.message}</div>;
    }
    // Attach empty member arrays so GuestWithMembers type is satisfied
    guests = (fallback.data || []).map(g => ({ ...g, guest_members: [] })) as any;
    error = null;
  }

  // Filter out soft-deleted members (is_active = false)
  guests = (guests || []).map(g => ({
    ...g,
    guest_members: ((g as any).guest_members || []).filter((m: any) => m.is_active !== false),
  })) as any;

  // Seating (Phase 8) — tables + per-person assignments. Degrades to empty if the
  // §12 migration hasn't been applied yet, so the guest list still renders.
  const [tablesRes, assignmentsRes] = await Promise.all([
    supabase.from('seating_tables').select('id, name, capacity').order('sort_order').order('created_at'),
    supabase.from('seat_assignments').select('table_id, guest_id, guest_member_id'),
  ]);
  const seatingTables = (tablesRes.data || []).map(t => ({ id: t.id, name: t.name, capacity: t.capacity }));
  // personKey ("guest:<id>" | "member:<id>") → table_id
  const initialSeating: Record<string, string> = {};
  for (const a of assignmentsRes.data || []) {
    if (a.guest_id) initialSeating[`guest:${a.guest_id}`] = a.table_id;
    if (a.guest_member_id) initialSeating[`member:${a.guest_member_id}`] = a.table_id;
  }

  // Get the base URL for QR code links.
  // Priority: explicit env var → Vercel auto-injected URL → localhost for local dev
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL
    || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null)
    || 'http://localhost:3000';

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Guest Management</h1>
          <p className={styles.subtitle}>Add guests and generate their unique QR codes.</p>
        </div>
      </div>

      <GuestManager
        initialGuests={guests || []}
        baseUrl={baseUrl}
        seatingTables={seatingTables}
        initialSeating={initialSeating}
      />
    </div>
  );
}
