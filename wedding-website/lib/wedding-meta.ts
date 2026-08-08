import { supabaseAdmin } from '@/lib/supabase';

/**
 * Couple/date pulled from the `wedding_info` settings, for use in page metadata,
 * social share cards, and generated documents. Falls back to neutral placeholders
 * so a fresh, unconfigured deployment never ships another couple's names.
 */
export interface WeddingMeta {
  partner1: string;
  partner2: string;
  /** "Partner One & Partner Two" */
  coupleNames: string;
  /** "October 10, 2026" — empty string if unset */
  weddingDate: string;
  /** IANA time zone used for the wedding-day countdown. */
  weddingTimezone: string;
  /** Optional small heading displayed above the couple's names. */
  heroLabel: string;
  /** True once the couple names have actually been configured. */
  configured: boolean;
}

export async function getWeddingMeta(): Promise<WeddingMeta> {
  let partner1 = '';
  let partner2 = '';
  let weddingDate = '';
  let weddingTimezone = 'America/Port_of_Spain';
  let heroLabel = '';

  try {
    const { data } = await supabaseAdmin
      .from('wedding_info')
      .select('section, title, content')
      .in('section', ['couple', 'wedding_date', 'wedding_timezone', 'hero_label']);

    for (const row of data || []) {
      if (row.section === 'couple') {
        partner1 = row.title || '';
        partner2 = row.content || '';
      } else if (row.section === 'wedding_date') {
        weddingDate = row.title || '';
      } else if (row.section === 'wedding_timezone') {
        weddingTimezone = row.content || weddingTimezone;
      } else if (row.section === 'hero_label') {
        heroLabel = row.content || '';
      }
    }
  } catch {
    /* fall through to neutral defaults */
  }

  const configured = !!(partner1 || partner2);
  const p1 = partner1 || 'Partner One';
  const p2 = partner2 || 'Partner Two';

  return {
    partner1: p1,
    partner2: p2,
    coupleNames: `${p1} & ${p2}`,
    weddingDate,
    weddingTimezone,
    heroLabel,
    configured,
  };
}
