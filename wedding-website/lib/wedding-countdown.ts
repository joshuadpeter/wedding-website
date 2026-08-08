import { DEFAULT_TIMEZONE, isValidTimezone, zonedWallClockToUtc } from '@/lib/timezones';

/**
 * Countdown maths for the homepage hero.
 *
 * Pure and dependency-free so it can be unit-tested — `getWeddingTimeRemaining`
 * takes `now` as an argument for exactly that reason.
 */

/**
 * Used when the configured date can't be parsed. Inherited from the original
 * inline version in LandingClient; a fresh deployment with no date saved still
 * counts down to this one until settings are filled in.
 */
const FALLBACK_WEDDING_DATE = { year: 2026, month: 10, day: 10 };

/** Resolve the configured wedding day to midnight in the wedding's time zone. */
export function getWeddingDate(dateText: string, timeZone?: string): Date {
  // A zone that isn't one we offer would throw inside zonedWallClockToUtc and
  // take the whole hero down with it. Settings validates on write, so this only
  // fires for a hand-edited row — but the homepage is the wrong place to find out.
  const zone = isValidTimezone(timeZone) ? timeZone! : DEFAULT_TIMEZONE;

  const parsed = new Date(dateText);
  const valid = !Number.isNaN(parsed.getTime());
  const { year, month, day } = valid
    ? {
        year: parsed.getUTCFullYear(),
        month: parsed.getUTCMonth() + 1,
        day: parsed.getUTCDate(),
      }
    : FALLBACK_WEDDING_DATE;

  return zonedWallClockToUtc(year, month, day, 0, 0, zone);
}

export interface WeddingTimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  complete: boolean;
}

/** Whole days first, then the remainder as hours/minutes/seconds. */
export function getWeddingTimeRemaining(
  targetDate: Date,
  now = new Date(),
): WeddingTimeRemaining {
  const diff = targetDate.getTime() - now.getTime();

  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, complete: true };
  }

  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    complete: false,
  };
}
