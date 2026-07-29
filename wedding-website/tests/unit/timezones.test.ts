import { describe, it, expect } from 'vitest';
import { zonedWallClockToUtc, isValidTimezone, DEFAULT_TIMEZONE } from '@/lib/timezones';

// The countdown's correctness hinges on this helper: "midnight on the wedding day
// in zone X" must map to the right absolute UTC instant, DST included.
describe('zonedWallClockToUtc', () => {
  const iso = (y: number, mo: number, d: number, tz: string) =>
    zonedWallClockToUtc(y, mo, d, 0, 0, tz).toISOString();

  it('maps midnight in fixed-offset zones to the correct UTC instant', () => {
    // Trinidad (AST, always -04:00) — the project default; reproduces the old -04:00 pin
    expect(iso(2026, 10, 10, 'America/Port_of_Spain')).toBe('2026-10-10T04:00:00.000Z');
  });

  it('handles zones ahead of UTC (previous calendar day in UTC)', () => {
    expect(iso(2026, 10, 10, 'Asia/Tokyo')).toBe('2026-10-09T15:00:00.000Z');      // +09:00
    expect(iso(2026, 10, 10, 'Australia/Sydney')).toBe('2026-10-09T13:00:00.000Z'); // +11:00 (AEDT)
    expect(iso(2026, 10, 10, 'Europe/London')).toBe('2026-10-09T23:00:00.000Z');    // +01:00 (BST)
  });

  it('resolves DST correctly for the same zone across the year', () => {
    // America/New_York: EST (-05:00) in January, EDT (-04:00) in July
    expect(iso(2026, 1, 15, 'America/New_York')).toBe('2026-01-15T05:00:00.000Z');
    expect(iso(2026, 7, 15, 'America/New_York')).toBe('2026-07-15T04:00:00.000Z');
  });

  it('preserves the hour/minute components', () => {
    expect(zonedWallClockToUtc(2026, 6, 1, 14, 30, 'America/New_York').toISOString())
      .toBe('2026-06-01T18:30:00.000Z'); // 14:30 EDT -> 18:30 UTC
  });

  it('falls back to the UTC interpretation for an invalid zone', () => {
    expect(zonedWallClockToUtc(2026, 10, 10, 0, 0, 'Not/AZone').toISOString())
      .toBe('2026-10-10T00:00:00.000Z');
  });
});

describe('isValidTimezone', () => {
  it('accepts an offered zone and the default', () => {
    expect(isValidTimezone('America/New_York')).toBe(true);
    expect(isValidTimezone(DEFAULT_TIMEZONE)).toBe(true);
  });
  it('rejects unknown, empty, or nullish values', () => {
    expect(isValidTimezone('Mars/Olympus')).toBe(false);
    expect(isValidTimezone('')).toBe(false);
    expect(isValidTimezone(undefined)).toBe(false);
    expect(isValidTimezone(null)).toBe(false);
  });
});
