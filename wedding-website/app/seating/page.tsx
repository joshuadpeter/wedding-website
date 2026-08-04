import type { Metadata } from 'next';
import { supabaseAdmin } from '@/lib/supabase';
import { getWeddingMeta } from '@/lib/wedding-meta';
import SeatFinder, { type FinderTable, type FinderPerson } from './SeatFinder';
import styles from './seating-public.module.css';

// The full guest list is intentionally public under the chosen venue-QR model,
// but it should never be indexed by search engines.
export const metadata: Metadata = {
  title: 'Find Your Seat',
  robots: { index: false, follow: false },
};

// Always render fresh — seating can change right up to the day of the event.
export const dynamic = 'force-dynamic';

export default async function PublicSeatingPage() {
  const meta = await getWeddingMeta();

  // Read via the service role (no anon DB access). Only names + table are exposed —
  // never email/phone/dietary/notes.
  const [tablesRes, guestsRes, assignmentsRes] = await Promise.all([
    supabaseAdmin
      .from('seating_tables')
      .select('id, name, capacity, sort_order')
      .order('sort_order')
      .order('created_at'),
    supabaseAdmin
      .from('guests')
      .select('id, first_name, last_name, guest_members(id, first_name, last_name, is_attending, is_active)')
      .eq('rsvp_status', 'attending')
      .eq('is_active', true),
    supabaseAdmin.from('seat_assignments').select('table_id, guest_id, guest_member_id'),
  ]);

  // person key ("guest:<id>" | "member:<id>") → table id
  const assignedTable = new Map<string, string>();
  for (const a of assignmentsRes.data || []) {
    if (a.guest_id) assignedTable.set(`guest:${a.guest_id}`, a.table_id);
    if (a.guest_member_id) assignedTable.set(`member:${a.guest_member_id}`, a.table_id);
  }

  // Flatten attending guests + attending members, attaching each to their table.
  const people: FinderPerson[] = [];
  for (const g of guestsRes.data || []) {
    const gKey = `guest:${g.id}`;
    const gTable = assignedTable.get(gKey);
    if (gTable) {
      people.push({ name: `${g.first_name} ${g.last_name}`.trim(), tableId: gTable });
    }
    for (const m of g.guest_members || []) {
      if (m.is_attending !== true || m.is_active === false) continue;
      const mKey = `member:${m.id}`;
      const mTable = assignedTable.get(mKey);
      if (mTable) {
        people.push({ name: `${m.first_name} ${m.last_name || ''}`.trim(), tableId: mTable });
      }
    }
  }

  const tables: FinderTable[] = (tablesRes.data || [])
    .map(t => ({
      id: t.id,
      name: t.name,
      people: people
        .filter(p => p.tableId === t.id)
        .sort((a, b) => a.name.localeCompare(b.name)),
    }))
    // Only show tables that actually have someone seated.
    .filter(t => t.people.length > 0);

  const totalSeated = people.length;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        {meta.configured && <p className={styles.couple}>{meta.coupleNames}</p>}
        <h1 className={styles.title}>Find Your Seat</h1>
        <p className={styles.subtitle}>Search for your name to see your table.</p>
      </header>

      {totalSeated === 0 ? (
        <p className={styles.empty}>Seating hasn&apos;t been arranged yet. Please check back closer to the day.</p>
      ) : (
        <SeatFinder tables={tables} totalSeated={totalSeated} />
      )}
    </main>
  );
}
