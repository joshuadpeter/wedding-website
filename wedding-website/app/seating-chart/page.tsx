import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import QRCode from 'qrcode';
import { createClient } from '@/utils/supabase/server';
import { getWeddingMeta } from '@/lib/wedding-meta';
import PrintButton from './PrintButton';
import styles from './seating-chart.module.css';

export const metadata: Metadata = {
  title: 'Seating Cards',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

type ChartTable = { id: string; name: string; people: string[] };

// Name size steps so every table fits one 5×7 card and stays readable at a
// glance: big for small tables, two columns for the largest.
const sizeFor = (n: number) => (n <= 9 ? styles.namesL : n <= 13 ? styles.namesM : styles.namesS);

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

  // Board order (sort_order); only tables with someone seated; names alphabetized.
  const tables: ChartTable[] = (tablesRes.data || [])
    .map(t => ({ id: t.id, name: t.name, people: (byTable.get(t.id) || []).sort((a, b) => a.localeCompare(b)) }))
    .filter(t => t.people.length > 0);

  // Cover card: QR to the public seat finder. Same base-URL priority as the
  // guest QR codes (explicit env → Vercel URL → localhost for dev).
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL
    || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null)
    || 'http://localhost:3000';
  const finderUrl = `${baseUrl.replace(/\/$/, '')}/seating`;
  const qrSvg = await QRCode.toString(finderUrl, {
    type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#2c3e5a', light: '#ffffff' },
  });

  const rule = <div className={styles.rule} aria-hidden="true"><span /><span className={styles.dot} /><span /></div>;

  return (
    <main className={styles.page}>
      <PrintButton cardCount={tables.length + 1} />

      <div className={styles.cards}>
        {/* ── Card 1: scan to find your seat ── */}
        <section className={`${styles.card} ${styles.cover}`}>
          {meta.configured && <p className={styles.couple}>{meta.coupleNames}</p>}
          <h1 className={styles.coverTitle}>Skip the line</h1>
          <p className={styles.coverSub}>Scan to find your seat</p>
          {/* Generated locally by `qrcode` from our own URL — no user input. */}
          <div className={styles.qr} dangerouslySetInnerHTML={{ __html: qrSvg }} />
          <div className={styles.coverFoot}>
            {rule}
            {meta.weddingDate && <p className={styles.date}>{meta.weddingDate}</p>}
          </div>
        </section>

        {/* ── One card per table, in board order ── */}
        {tables.length === 0 ? (
          <p className={styles.empty}>No one is seated yet. Assign guests on the seating board first.</p>
        ) : tables.map(t => (
          <section key={t.id} className={styles.card}>
            {meta.configured && <p className={styles.coupleSmall}>{meta.coupleNames}</p>}
            <h2 className={styles.tableName}>{t.name}</h2>
            {rule}
            <ul className={`${styles.people} ${sizeFor(t.people.length)}`}>
              {t.people.map((name, i) => (
                <li key={i}>{name}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
