import { describe, it, expect } from 'vitest';
import { matchesGuestFilters, collectTags, EMPTY_FILTERS, type GuestFilters } from '@/lib/guest-filters';

const guest = (over: Partial<Record<string, unknown>> = {}) => ({
  first_name: 'Alex', last_name: 'Smith', email: 'alex@example.com',
  rsvp_status: 'attending', ceremony_invited: true, printed_invite: false, tag: 'Family',
  ...over,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
}) as any;

const withFilters = (over: Partial<GuestFilters> = {}): GuestFilters => ({ ...EMPTY_FILTERS, ...over });

describe('matchesGuestFilters', () => {
  it('matches everything when nothing is set', () => {
    expect(matchesGuestFilters(guest(), EMPTY_FILTERS)).toBe(true);
  });

  describe('search', () => {
    it('matches on name, case-insensitively and partially', () => {
      expect(matchesGuestFilters(guest(), withFilters({ search: 'alex' }))).toBe(true);
      expect(matchesGuestFilters(guest(), withFilters({ search: 'SMITH' }))).toBe(true);
      expect(matchesGuestFilters(guest(), withFilters({ search: 'lex Smi' }))).toBe(true);
    });

    it('matches on email', () => {
      expect(matchesGuestFilters(guest(), withFilters({ search: 'example.com' }))).toBe(true);
    });

    it('rejects a non-match, and survives a null email', () => {
      expect(matchesGuestFilters(guest(), withFilters({ search: 'jordan' }))).toBe(false);
      expect(matchesGuestFilters(guest({ email: null }), withFilters({ search: 'alex' }))).toBe(true);
      expect(matchesGuestFilters(guest({ email: null }), withFilters({ search: 'zzz' }))).toBe(false);
    });
  });

  it('filters by RSVP status', () => {
    expect(matchesGuestFilters(guest(), withFilters({ status: 'attending' }))).toBe(true);
    expect(matchesGuestFilters(guest(), withFilters({ status: 'declined' }))).toBe(false);
  });

  it('filters by ceremony invitation, both ways', () => {
    expect(matchesGuestFilters(guest({ ceremony_invited: true }), withFilters({ ceremony: 'yes' }))).toBe(true);
    expect(matchesGuestFilters(guest({ ceremony_invited: true }), withFilters({ ceremony: 'no' }))).toBe(false);
    expect(matchesGuestFilters(guest({ ceremony_invited: false }), withFilters({ ceremony: 'no' }))).toBe(true);
  });

  it('filters by printed invite, both ways', () => {
    expect(matchesGuestFilters(guest({ printed_invite: true }), withFilters({ printed: 'yes' }))).toBe(true);
    expect(matchesGuestFilters(guest({ printed_invite: false }), withFilters({ printed: 'yes' }))).toBe(false);
    expect(matchesGuestFilters(guest({ printed_invite: false }), withFilters({ printed: 'no' }))).toBe(true);
  });

  it('filters by tag, treating a null tag as empty', () => {
    expect(matchesGuestFilters(guest({ tag: 'Family' }), withFilters({ tag: 'Family' }))).toBe(true);
    expect(matchesGuestFilters(guest({ tag: 'Friend' }), withFilters({ tag: 'Family' }))).toBe(false);
    expect(matchesGuestFilters(guest({ tag: null }), withFilters({ tag: '' }))).toBe(true);
  });

  it('combines filters with AND', () => {
    const g = guest({ rsvp_status: 'attending', tag: 'Family' });
    expect(matchesGuestFilters(g, withFilters({ status: 'attending', tag: 'Family' }))).toBe(true);
    // One mismatch is enough to exclude.
    expect(matchesGuestFilters(g, withFilters({ status: 'attending', tag: 'Work' }))).toBe(false);
  });
});

describe('collectTags', () => {
  it('returns each tag once, sorted, ignoring blanks', () => {
    const tags = collectTags([
      guest({ tag: 'Work' }), guest({ tag: 'Family' }),
      guest({ tag: 'Family' }), guest({ tag: null }), guest({ tag: '' }),
    ]);
    expect(tags).toEqual(['Family', 'Work']);
  });

  it('handles an empty guest list', () => {
    expect(collectTags([])).toEqual([]);
  });
});
