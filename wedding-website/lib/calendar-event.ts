import { zonedWallClockToUtc, isValidTimezone, DEFAULT_TIMEZONE } from './timezones';

/**
 * Calendar-event helpers for the "Add to Calendar" feature.
 *
 * Pure functions (no DB / framework deps) so they can be unit-tested directly.
 * Consumed by the /api/calendar route (ICS download for Apple/Outlook/Android)
 * and the homepage's Google Calendar link.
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
  /** Days before the event to fire a reminder. Omit/0 for no reminder. */
  reminderDaysBefore?: number;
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

/** "20261010T180000Z" — the ICS/Google UTC timestamp format. */
export function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Escapes text for ICS fields (RFC 5545): backslash, semicolon, comma, newline. */
export function escapeIcsText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Full .ics file body, or null when the date is unparseable. */
export function buildIcs(input: CalendarEventInput): string | null {
  const times = buildEventTimes(input);
  if (!times) return null;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Wedding Website//Add to Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:wedding-${utcStamp(times.start)}@wedding-website`,
    `DTSTAMP:${utcStamp(new Date())}`,
    `DTSTART:${utcStamp(times.start)}`,
    `DTEND:${utcStamp(times.end)}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
    `LOCATION:${escapeIcsText(input.location)}`,
    `DESCRIPTION:${escapeIcsText(input.description)}`,
  ];

  // Reminder. VALARM is the only portable way to ship an alarm with the event —
  // Google's "add event" URL format has no reminder parameter.
  const days = input.reminderDaysBefore ?? 0;
  if (days > 0) {
    lines.push(
      'BEGIN:VALARM',
      `TRIGGER:-P${Math.round(days)}D`,
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`${input.title} — in ${Math.round(days)} days`)}`,
      'END:VALARM',
    );
  }

  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n');
}

/**
 * Prefilled Google Calendar "add event" URL, or null when unparseable.
 *
 * Used for desktop, where browsers can't render text/calendar inline and would
 * otherwise save an .ics file. Note Google's URL format has **no reminder
 * parameter** — the 3-day alarm only survives on the .ics (mobile) path.
 */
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

