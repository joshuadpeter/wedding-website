import { zonedWallClockToUtc, isValidTimezone, DEFAULT_TIMEZONE } from './timezones';

/**
 * Calendar-event helpers for the homepage "Add to Calendar" button.
 *
 * Pure functions (no DB / framework deps) so they can be unit-tested directly.
 *
 * We link to Google Calendar rather than serving an .ics file: both Android
 * Chrome and desktop browsers save a .ics as a download instead of opening the
 * calendar app, which guests find confusing. The trade-off is that Google's
 * URL format has no reminder parameter, so guests keep their own default
 * notification rather than one we set.
 */

export interface CalendarEventInput {
  title: string;
  /** Display date string as stored in settings, e.g. "October 10, 2026". */
  dateStr: string;
  /** Event start wall-clock time, e.g. "2:00 PM" (falls back to 4:00 PM). */
  timeStr: string;
  durationHours: number;
  /** IANA time zone the wall-clock times are anchored to. */
  timeZone: string;
  location: string;
  description: string;
}

/** Parses "2:00 PM" / "2 PM" / "14:00" → { hour, minute } (24h), or null. */
export function parseTimeString(t: string | null | undefined): { hour: number; minute: number } | null {
  const m = (t || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let hour = parseInt(m[1], 10);
  const minute = m[2] ? parseInt(m[2], 10) : 0;
  const ampm = m[3]?.toLowerCase();
  if (hour > 23 || minute > 59) return null;
  if (ampm === 'pm' && hour < 12) hour += 12;
  if (ampm === 'am' && hour === 12) hour = 0;
  return { hour, minute };
}

/** UTC start/end for the event, or null when the date can't be parsed. */
export function buildEventTimes(input: CalendarEventInput): { start: Date; end: Date } | null {
  const parsedDate = new Date(input.dateStr);
  if (isNaN(parsedDate.getTime())) return null;
  const time = parseTimeString(input.timeStr) ?? { hour: 16, minute: 0 };
  const tz = isValidTimezone(input.timeZone) ? input.timeZone : DEFAULT_TIMEZONE;
  const start = zonedWallClockToUtc(
    parsedDate.getFullYear(),
    parsedDate.getMonth() + 1,
    parsedDate.getDate(),
    time.hour,
    time.minute,
    tz,
  );
  const end = new Date(start.getTime() + input.durationHours * 3600_000);
  return { start, end };
}

/** "20261010T180000Z" — the Google Calendar UTC timestamp format. */
export function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Prefilled Google Calendar "add event" URL, or null when unparseable. */
export function buildGoogleCalendarUrl(input: CalendarEventInput): string | null {
  const times = buildEventTimes(input);
  if (!times) return null;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: input.title,
    dates: `${utcStamp(times.start)}/${utcStamp(times.end)}`,
    location: input.location,
    details: input.description,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
