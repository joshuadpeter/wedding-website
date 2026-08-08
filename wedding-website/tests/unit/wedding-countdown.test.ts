import { describe, expect, it } from 'vitest';
import { getWeddingDate, getWeddingTimeRemaining } from '@/lib/wedding-countdown';

describe('getWeddingDate', () => {
  it('anchors the wedding day to midnight in the configured time zone', () => {
    expect(getWeddingDate('October 10, 2026', 'America/Port_of_Spain').toISOString())
      .toBe('2026-10-10T04:00:00.000Z');
  });

  it('reads the same wall-clock day in a different zone', () => {
    // The point of the whole exercise: every guest sees the same number of
    // days regardless of where they or the server are.
    expect(getWeddingDate('October 10, 2026', 'Europe/London').toISOString())
      .toBe('2026-10-09T23:00:00.000Z');
  });

  it('falls back to the default zone rather than throwing on a bad one', () => {
    // Settings validates on write, so this only fires for a hand-edited row —
    // but an unrecognised zone used to take the whole hero down with it.
    expect(() => getWeddingDate('October 10, 2026', 'Mars/Olympus_Mons')).not.toThrow();
    expect(getWeddingDate('October 10, 2026', 'Mars/Olympus_Mons').toISOString())
      .toBe(getWeddingDate('October 10, 2026').toISOString());
  });

  it('falls back to a fixed date when the configured one is unparseable', () => {
    expect(getWeddingDate('not a date', 'America/Port_of_Spain').toISOString())
      .toBe('2026-10-10T04:00:00.000Z');
  });
});

describe('getWeddingTimeRemaining', () => {

  it('returns the whole days remaining at request time', () => {
    const target = new Date('2026-10-10T04:00:00.000Z');
    const now = new Date('2026-10-08T16:00:00.000Z');

    expect(getWeddingTimeRemaining(target, now)).toMatchObject({
      days: 1,
      hours: 12,
      complete: false,
    });
  });

  it('stops at zero once the wedding day begins', () => {
    const target = new Date('2026-10-10T04:00:00.000Z');
    const now = new Date('2026-10-10T04:00:01.000Z');

    expect(getWeddingTimeRemaining(target, now)).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      complete: true,
    });
  });
});
