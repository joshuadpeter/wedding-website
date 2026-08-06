import { describe, it, expect } from 'vitest';
import {
  parseTimeString,
  buildEventTimes,
  buildIcs,
  buildGoogleCalendarUrl,
  escapeIcsText,
  utcStamp,
} from '@/lib/calendar-event';

const input = {
  title: 'Alex & Jordan — Wedding',
  dateStr: 'October 10, 2026',
  timeStr: '2:00 PM',
  durationHours: 8,
  timeZone: 'America/Port_of_Spain', // fixed UTC-4, no DST
  location: 'The Venue, 1 Seaside Lane',
  description: "We can't wait to celebrate with you!",
};

describe('parseTimeString', () => {
  it('parses 12-hour times', () => {
    expect(parseTimeString('2:00 PM')).toEqual({ hour: 14, minute: 0 });
    expect(parseTimeString('9:30 am')).toEqual({ hour: 9, minute: 30 });
    expect(parseTimeString('12 PM')).toEqual({ hour: 12, minute: 0 });
    expect(parseTimeString('12:15 AM')).toEqual({ hour: 0, minute: 15 });
  });
  it('parses 24-hour times', () => {
    expect(parseTimeString('14:00')).toEqual({ hour: 14, minute: 0 });
  });
  it('rejects junk', () => {
    expect(parseTimeString('soon')).toBeNull();
    expect(parseTimeString('')).toBeNull();
    expect(parseTimeString('25:00')).toBeNull();
  });
});

describe('buildEventTimes', () => {
  it('anchors the wall-clock time to the configured zone (UTC-4 → 18:00Z)', () => {
    const times = buildEventTimes(input)!;
    expect(times.start.toISOString()).toBe('2026-10-10T18:00:00.000Z');
    expect(times.end.getTime() - times.start.getTime()).toBe(8 * 3600_000);
  });
  it('returns null for an unparseable date', () => {
    expect(buildEventTimes({ ...input, dateStr: 'sometime soon' })).toBeNull();
  });
  it('falls back to 4 PM when the time is unparseable', () => {
    const times = buildEventTimes({ ...input, timeStr: 'after lunch' })!;
    expect(times.start.toISOString()).toBe('2026-10-10T20:00:00.000Z');
  });
});

describe('ICS output', () => {
  it('contains the required fields with UTC stamps', () => {
    const ics = buildIcs(input)!;
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART:20261010T180000Z');
    expect(ics).toContain('DTEND:20261011T020000Z');
    expect(ics).toContain('SUMMARY:Alex & Jordan — Wedding');
    expect(ics).toContain('LOCATION:The Venue\\, 1 Seaside Lane');
    expect(ics).toContain('END:VCALENDAR');
  });
  it('escapes ICS special characters', () => {
    expect(escapeIcsText('a,b;c\nd\\e')).toBe('a\\,b\\;c\\nd\\\\e');
  });
  it('utcStamp formats without separators', () => {
    expect(utcStamp(new Date('2026-10-10T18:00:00.000Z'))).toBe('20261010T180000Z');
  });
});

describe('reminder (VALARM)', () => {
  it('emits a 3-day-before alarm when requested', () => {
    const ics = buildIcs({ ...input, reminderDaysBefore: 3 })!;
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('TRIGGER:-P3D');
    expect(ics).toContain('ACTION:DISPLAY');
    expect(ics).toContain('END:VALARM');
    // The alarm must sit inside the event, before END:VEVENT.
    expect(ics.indexOf('BEGIN:VALARM')).toBeLessThan(ics.indexOf('END:VEVENT'));
  });

  it('omits the alarm when no reminder is set', () => {
    expect(buildIcs(input)).not.toContain('VALARM');
    expect(buildIcs({ ...input, reminderDaysBefore: 0 })).not.toContain('VALARM');
  });
});

describe('buildGoogleCalendarUrl (desktop path)', () => {
  it('builds a prefilled template URL with the same UTC window as the ICS', () => {
    const url = buildGoogleCalendarUrl(input)!;
    expect(url).toContain('https://calendar.google.com/calendar/render?');
    expect(url).toContain('action=TEMPLATE');
    expect(url).toContain('dates=20261010T180000Z%2F20261011T020000Z');
    expect(url).toContain('text=Alex+%26+Jordan');
  });
  it('returns null when the date is unparseable', () => {
    expect(buildGoogleCalendarUrl({ ...input, dateStr: '???' })).toBeNull();
  });
});
