import { describe, it, expect } from 'vitest';
import {
  parseTimeString,
  buildEventTimes,
  buildGoogleCalendarUrl,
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

describe('utcStamp', () => {
  it('formats without separators or milliseconds', () => {
    expect(utcStamp(new Date('2026-10-10T18:00:00.000Z'))).toBe('20261010T180000Z');
  });
});

describe('buildGoogleCalendarUrl', () => {
  it('builds a prefilled template URL', () => {
    const url = buildGoogleCalendarUrl(input)!;
    expect(url).toContain('https://calendar.google.com/calendar/render?');
    expect(url).toContain('action=TEMPLATE');
    expect(url).toContain('dates=20261010T180000Z%2F20261011T020000Z');
    expect(url).toContain('text=Alex+%26+Jordan');
  });
  it('encodes location and details', () => {
    const url = buildGoogleCalendarUrl(input)!;
    expect(url).toContain('location=The+Venue%2C+1+Seaside+Lane');
    expect(url).toContain('details=');
  });
  it('returns null when the date is unparseable', () => {
    expect(buildGoogleCalendarUrl({ ...input, dateStr: '???' })).toBeNull();
  });
});
