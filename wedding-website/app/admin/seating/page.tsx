import { createClient } from '@/utils/supabase/server';
import { guestSeatingStatus, memberSeatingStatus } from '@/lib/seating-status';
import { parseVenuePage, VENUE_PAGE_SECTION } from '@/lib/venue-page';
import SeatingManager, { type SeatPerson, type SeatTable } from './SeatingManager';
import styles from './seating.module.css';

export default async function SeatingPage() {
  const supabase = await createClient();

  const [tablesRes, guestsRes, assignmentsRes, visibilityRes, venueRes] = await Promise.all([
    supabase.from('seating_tables').select('id, name, capacity, sort_order').order('sort_order').order('created_at'),
    // Load ALL active guests (not just attending) so the board can flag people who
    // declined or haven't responded — avoids seating someone who won't attend.
    supabase
      .from('guests')
      .select('id, first_name, last_name, party_name, rsvp_status, guest_members(id, first_name, last_name, is_attending, is_active)')
      .eq('is_active', true)
      .order('last_name'),
    supabase.from('seat_assignments').select('table_id, guest_id, guest_member_id'),
    supabase.from('wedding_info').select('content').eq('section', 'seating_visible').maybeSingle(),
    supabase.from('wedding_info').select('content').eq('section', VENUE_PAGE_SECTION).maybeSingle(),
  ]);

  const seatingVisible = visibilityRes.data?.content === 'true';

  const tables: SeatTable[] = (tablesRes.data || []).map(t => ({
    id: t.id, name: t.name, capacity: t.capacity,
  }));

  // Map each person → their assigned table (personKey = "guest:<id>" | "member:<id>").
  const assignedTable = new Map<string, string>();
  for (const a of assignmentsRes.data || []) {
    if (a.guest_id) assignedTable.set(`guest:${a.guest_id}`, a.table_id);
    if (a.guest_member_id) assignedTable.set(`member:${a.guest_member_id}`, a.table_id);
  }

  // Flatten guests + members, tagging each with an RSVP status the board can flag.
  const people: SeatPerson[] = [];
  for (const g of guestsRes.data || []) {
    const partyName = g.party_name || `${g.first_name} ${g.last_name}`.trim();
    const gStatus = guestSeatingStatus(g.rsvp_status);
    const gKey = `guest:${g.id}`;
    people.push({
      key: gKey, type: 'guest', id: g.id,
      name: `${g.first_name} ${g.last_name}`.trim(),
      partyName, tableId: assignedTable.get(gKey) ?? null, status: gStatus,
    });
    for (const m of g.guest_members || []) {
      if (m.is_active === false) continue;
      // A member's effective status factors in the primary guest: if the party
      // declined or hasn't responded, the member inherits that.
      const mStatus = memberSeatingStatus(gStatus, m.is_attending);
      const mKey = `member:${m.id}`;
      people.push({
        key: mKey, type: 'member', id: m.id,
        name: `${m.first_name} ${m.last_name || ''}`.trim(),
        partyName, tableId: assignedTable.get(mKey) ?? null, status: mStatus,
      });
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Seating Chart</h1>
        <p className={styles.subtitle}>
          Drag a guest — or a whole party — onto a table, or click them to pick a table by name or number.
        </p>
      </div>
      <SeatingManager
        initialTables={tables}
        people={people}
        initialSeatingVisible={seatingVisible}
        initialVenuePage={parseVenuePage(venueRes.data?.content)}
      />
    </div>
  );
}
