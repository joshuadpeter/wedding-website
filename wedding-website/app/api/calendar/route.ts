import { supabaseAdmin } from '@/lib/supabase';
import { buildIcs } from '@/lib/calendar-event';
import { DEFAULT_TIMEZONE } from '@/lib/timezones';

export const dynamic = 'force-dynamic';

/** Event time from a JSON `{ time }` blob or a legacy plain string. */
function parseEventTime(content: string | null | undefined, fallback: string): string {
  if (!content) return fallback;
  try {
    const parsed = JSON.parse(content);
    return parsed.time || fallback;
  } catch {
    return content;
  }
}

/**
 * GET /api/calendar[?e=reception]
 *
 * Serves the wedding as a downloadable .ics file — the universal "add to
 * calendar" format (Apple Calendar, Outlook, Android). Public by design: it
 * exposes only the same content as the public homepage (couple names, date,
 * event time, venue). `?e=reception` starts the event at the reception time
 * instead of the ceremony (used for reception-only guests).
 */
export async function GET(request: Request) {
  const { data: infoList } = await supabaseAdmin
    .from('wedding_info')
    .select('section, title, content')
    .in('section', ['couple', 'wedding_date', 'wedding_timezone', 'ceremony', 'reception', 'venue']);

  const info = (infoList || []).reduce<Record<string, { title: string; content: string | null }>>(
    (acc, row) => { acc[row.section] = row; return acc; },
    {},
  );

  const partner1 = info.couple?.title || '';
  const partner2 = info.couple?.content || '';
  const dateStr = info.wedding_date?.title || '';
  if (!dateStr) return new Response('Wedding date not configured.', { status: 404 });

  const receptionOnly = new URL(request.url).searchParams.get('e') === 'reception';
  const timeStr = receptionOnly
    ? parseEventTime(info.reception?.content, '6:30 PM')
    : parseEventTime(info.ceremony?.content, '4:00 PM');

  const title = partner1 && partner2 ? `${partner1} & ${partner2} — Wedding` : 'Wedding Day';
  const location = [info.venue?.title, info.venue?.content?.replace(/\r?\n/g, ', ')]
    .filter(Boolean)
    .join(', ');

  const ics = buildIcs({
    title,
    dateStr,
    timeStr,
    // Ceremony guests get the full day; reception-only a shorter window.
    durationHours: receptionOnly ? 5 : 8,
    timeZone: info.wedding_timezone?.content || DEFAULT_TIMEZONE,
    location,
    description: "We can't wait to celebrate with you!",
    reminderDaysBefore: 3,
  });
  if (!ics) return new Response('Wedding date not configured.', { status: 404 });

  // `inline` (not `attachment`) so phones hand the event straight to the
  // calendar app instead of saving a file the guest then has to find.
  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="wedding.ics"',
      'Cache-Control': 'no-store',
    },
  });
}
