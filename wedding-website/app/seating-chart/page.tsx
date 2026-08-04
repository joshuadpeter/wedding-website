import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getWeddingMeta } from '@/lib/wedding-meta';
import PrintButton from './PrintButton';
import styles from './seating-chart.module.css';

export const metadata: Metadata = {
  title: 'Seating Chart',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

type ChartTable = { id: string; name: string; people: string[] };

export default async function SeatingChartPage() {
  // Admin-only. This route lives outside /admin (for a clean, chrome-free print
  // page), so it does its own auth check.
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const meta = await getWeddingMeta();

  const [tablesRes, guestsRes, assignmentsRes] = await Promise.all([
    supabase.from('seating_tables').select('id, name, sort_order').order('sort_order').order('created_at'),
    supabase
      .from('guests')
      .select('id, first_name, last_name, guest_members(id, first_name, last_name, is_attending, is_active)')
      .eq('rsvp_status', 'attending')
      .eq('is_active', true),
    supabase.from('seat_assignments').select('table_id, guest_id, guest_member_id'),
  ]);

  // person key → table id
  const tableOf = new Map<string, string>();
  for (const a of assignmentsRes.data || []) {
    if (a.guest_id) tableOf.set(`g:${a.guest_id}`, a.table_id);
    if (a.guest_member_id) tableOf.set(`m:${a.guest_member_id}`, a.table_id);
  }

  // Attending people → name + their table.
  const byTable = new Map<string, string[]>();
  const push = (tid: string | undefined, name: string) => {
    if (!tid) return;
    if (!byTable.has(tid)) byTable.set(tid, []);
    byTable.get(tid)!.push(name);
  };
  for (const g of guestsRes.data || []) {
    push(tableOf.get(`g:${g.id}`), `${g.first_name} ${g.last_name}`.trim());
    for (const m of g.guest_members || []) {
      if (m.is_attending !== true || m.is_active === false) continue;
      push(tableOf.get(`m:${m.id}`), `${m.first_name} ${m.last_name || ''}`.trim());
    }
  }

  // Only tables with someone seated; names alphabetized within each table.
  const tables: ChartTable[] = (tablesRes.data || [])
    .map(t => ({ id: t.id, name: t.name, people: (byTable.get(t.id) || []).sort((a, b) => a.localeCompare(b)) }))
    .filter(t => t.people.length > 0);

  const totalSeated = tables.reduce((n, t) => n + t.people.length, 0);

  return (
    <main className={styles.page}>
      <PrintButton />

      <div className={styles.sheet}>
        <header className={styles.header}>
          {meta.configured && <p className={styles.couple}>{meta.coupleNames}</p>}
          <h1 className={styles.title}>Seating Chart</h1>
          {meta.weddingDate && <p className={styles.date}>{meta.weddingDate}</p>}
          <div className={styles.rule}><span /><span className={styles.dot} /><span /></div>
        </header>

        {tables.length === 0 ? (
          <p className={styles.empty}>No one is seated yet. Assign guests on the seating board first.</p>
        ) : (
          <div className={styles.grid}>
            {tables.map(t => (
              <section key={t.id} className={styles.table}>
                <h2 className={styles.tableName}>{t.name}</h2>
                <ul className={styles.people}>
                  {t.people.map((name, i) => (
                    <li key={i}>{name}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {tables.length > 0 && (
          <footer className={styles.footer}>{totalSeated} guests · {tables.length} tables</footer>
        )}
      </div>
    </main>
  );
}
