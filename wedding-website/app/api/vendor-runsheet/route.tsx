import { ImageResponse } from 'next/og';
import { requireAuth } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase';
import { getWeddingMeta } from '@/lib/wedding-meta';

export const runtime = 'nodejs';

/**
 * GET /api/vendor-runsheet
 *
 * Generates a vendor run-sheet as a PNG image (rendered via Satori/ImageResponse).
 * The client then embeds this into a PDF using pdf-lib.
 *
 * Admin-only: exposes the full vendor roster (contact details, notes), so it must
 * never be reachable unauthenticated. Reads go through the service-role client
 * only after the auth check passes.
 */
export async function GET() {
  try {
    await requireAuth();
  } catch {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const meta = await getWeddingMeta();
    const { data: vendors, error } = await supabaseAdmin
      .from('vendors')
      .select('*')
      .order('role', { ascending: true })
      .order('company_name', { ascending: true });

    if (error) {
      return new Response(`Error fetching vendors: ${error.message}`, { status: 500 });
    }

    const list = vendors || [];
    const byRole: Record<string, typeof list> = {};
    for (const v of list) { (byRole[v.role] ??= []).push(v); }

    const stats = {
      total: list.length,
      staffAttending: list.reduce((s, v) => s + (v.staff_attending || 0), 0),
      mealsNeeded: list.reduce((s, v) => s + (v.meals_needed || 0), 0),
      responded: list.filter(v => v.rsvp_responded).length,
    };

    const generated = new Date().toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
    });

    const WIDTH = 816;  // 8.5" at 96dpi
    const HEIGHT = 1056; // 11" at 96dpi

    return new ImageResponse(
      (
        <div style={{
          display: 'flex', flexDirection: 'column',
          width: '100%', height: '100%',
          fontFamily: 'system-ui, sans-serif',
          color: '#1f2937', backgroundColor: '#ffffff',
          padding: '48px',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            paddingBottom: '20px', marginBottom: '24px',
            borderBottom: '3px solid #879992',
          }}>
            <div style={{ fontSize: '28px', fontWeight: 700, color: '#111827', letterSpacing: '0.04em' }}>
              Vendor Run-Sheet
            </div>
            <div style={{ fontSize: '16px', color: '#6b7280', marginTop: '4px' }}>{meta.coupleNames}</div>
            {meta.weddingDate ? (
              <div style={{ fontSize: '13px', color: '#9ca3af', marginTop: '2px' }}>{meta.weddingDate}</div>
            ) : null}
          </div>

          {/* Summary */}
          <div style={{
            display: 'flex', justifyContent: 'center', gap: '40px',
            padding: '14px 0', marginBottom: '20px',
            border: '1px solid #e5e7eb', borderRadius: '8px',
            backgroundColor: '#f9fafb',
          }}>
            {[
              { val: stats.total, lbl: 'Vendors' },
              { val: stats.staffAttending, lbl: 'Staff' },
              { val: stats.mealsNeeded, lbl: 'Meals' },
              { val: `${stats.responded}/${stats.total}`, lbl: 'Responded' },
            ].map((item, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ fontSize: '22px', fontWeight: 700, color: '#374151' }}>{item.val}</div>
                <div style={{ fontSize: '10px', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.1em', marginTop: '2px' }}>{item.lbl}</div>
              </div>
            ))}
          </div>

          {/* Meals callout */}
          <div style={{
            display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px',
            padding: '10px', marginBottom: '22px',
            backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px',
            fontSize: '14px', fontWeight: 600, color: '#166534',
          }}>
            Total Vendor Meals Required: <span style={{ fontSize: '20px', fontWeight: 700 }}>{stats.mealsNeeded}</span>
          </div>

          {/* Role groups */}
          {Object.entries(byRole).sort(([a], [b]) => a.localeCompare(b)).map(([role, vs]) => (
            <div key={role} style={{ display: 'flex', flexDirection: 'column', marginBottom: '16px' }}>
              <div style={{
                fontSize: '13px', fontWeight: 700, textTransform: 'uppercase',
                letterSpacing: '0.08em', color: '#879992',
                borderBottom: '2px solid #879992', paddingBottom: '4px', marginBottom: '8px',
              }}>
                {role} ({vs.length})
              </div>
              {vs.map(v => (
                <div key={v.id} style={{
                  display: 'flex', flexDirection: 'column',
                  padding: '8px 12px', marginBottom: '4px',
                  border: '1px solid #e5e7eb', borderRadius: '4px',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#111827' }}>{v.company_name}</div>
                    <div style={{ fontSize: '10px', color: '#9ca3af' }}>{v.rsvp_responded ? '✓ Responded' : '⏳ Pending'}</div>
                  </div>
                  <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '1px' }}>
                    {v.contact_name}{v.phone ? ` · ${v.phone}` : ''}{v.email ? ` · ${v.email}` : ''}
                  </div>
                  <div style={{ display: 'flex', gap: '16px', fontSize: '11px', marginTop: '4px', flexWrap: 'wrap' }}>
                    <div><span style={{ fontWeight: 600, color: '#6b7280' }}>Staff:</span> {v.staff_attending}</div>
                    <div><span style={{ fontWeight: 600, color: '#6b7280' }}>Meals:</span> {v.meals_needed}</div>
                    {v.dietary_restrictions && <div><span style={{ fontWeight: 600, color: '#6b7280' }}>Dietary:</span> {v.dietary_restrictions}</div>}
                    {v.arrival_time && <div><span style={{ fontWeight: 600, color: '#6b7280' }}>Arrival:</span> {v.arrival_time}</div>}
                  </div>
                  {v.notes && (
                    <div style={{ fontSize: '11px', marginTop: '3px' }}>
                      <span style={{ fontWeight: 600, color: '#6b7280' }}>Notes:</span> {v.notes}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}

          {/* Footer */}
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            marginTop: 'auto', paddingTop: '10px',
            borderTop: '1px solid #d1d5db',
            fontSize: '10px', color: '#9ca3af',
          }}>
            <div>Generated: {generated}</div>
            <div>Vendor Run-Sheet — {meta.coupleNames}</div>
          </div>
        </div>
      ),
      { width: WIDTH, height: HEIGHT }
    );
  } catch (error: unknown) {
    console.error('Vendor run-sheet generation error:', error);
    return new Response(`Error generating run-sheet: ${error instanceof Error ? error.message : 'Unknown'}`, { status: 500 });
  }
}
