import { describe, it, expect } from 'vitest';
import { sortGuests, nextSort, parseStoredSort, SORT_KEYS, type SortKey } from '@/lib/guest-sort';

const guest = (over: Partial<Record<string, unknown>> = {}) => ({
  first_name: 'Alex', last_name: 'Smith', party_size: 1,
  rsvp_status: 'pending', ceremony_invited: true, attending_ceremony: null,
  access_count: 0, rsvp_responded_at: null, token_expires_at: null, tag: null,
  invite_sent_at: null,
  ...over,
}) as any;

/** Sorted first names, so expectations read as the visible order. */
const order = (guests: unknown[], key: SortKey, direction: 'asc' | 'desc' = 'asc') =>
  sortGuests(guests as any, { key, direction }).map((g: any) => g.first_name);

describe('sortGuests', () => {
  it('returns the list untouched when nothing is sorted', () => {
    const list = [guest({ first_name: 'Zoe' }), guest({ first_name: 'Adam' })];
    expect(sortGuests(list, null)).toBe(list);
  });

  it('does not mutate the input', () => {
    const list = [guest({ first_name: 'Zoe' }), guest({ first_name: 'Adam' })];
    sortGuests(list, { key: 'name', direction: 'asc' });
    expect(list.map(g => g.first_name)).toEqual(['Zoe', 'Adam']);
  });

  it('sorts by the displayed name, case-insensitively, and reverses', () => {
    const list = [guest({ first_name: 'zoe' }), guest({ first_name: 'Adam' }), guest({ first_name: 'Mia' })];
    expect(order(list, 'name')).toEqual(['Adam', 'Mia', 'zoe']);
    expect(order(list, 'name', 'desc')).toEqual(['zoe', 'Mia', 'Adam']);
  });

  it('sorts party size numerically, not as text', () => {
    // The bug worth guarding: string comparison puts 10 before 2.
    const list = [guest({ first_name: 'Ten', party_size: 10 }), guest({ first_name: 'Two', party_size: 2 })];
    expect(order(list, 'party')).toEqual(['Two', 'Ten']);
  });

  it('ranks ceremony from not-invited through reception-only to attending', () => {
    const list = [
      guest({ first_name: 'Attending', ceremony_invited: true, attending_ceremony: true }),
      guest({ first_name: 'NotInvited', ceremony_invited: false }),
      guest({ first_name: 'ReceptionOnly', ceremony_invited: true, attending_ceremony: false }),
    ];
    expect(order(list, 'ceremony')).toEqual(['NotInvited', 'ReceptionOnly', 'Attending']);
  });

  it('sorts by tag alphabetically, ignoring case', () => {
    const list = [
      guest({ first_name: 'Work', tag: 'work' }),
      guest({ first_name: 'Family', tag: 'Family' }),
      guest({ first_name: 'Friend', tag: 'Friend' }),
    ];
    expect(order(list, 'tag')).toEqual(['Family', 'Friend', 'Work']);
    expect(order(list, 'tag', 'desc')).toEqual(['Work', 'Friend', 'Family']);
  });

  it('sinks untagged guests to the bottom either way', () => {
    // Blank and null are both "no tag" — they shouldn't form their own group
    // at the top when the sort is reversed.
    const list = [
      guest({ first_name: 'Untagged', tag: null }),
      guest({ first_name: 'Work', tag: 'Work' }),
      guest({ first_name: 'Blank', tag: '   ' }),
      guest({ first_name: 'Family', tag: 'Family' }),
    ];
    expect(order(list, 'tag')).toEqual(['Family', 'Work', 'Blank', 'Untagged']);
    expect(order(list, 'tag', 'desc')).toEqual(['Work', 'Family', 'Blank', 'Untagged']);
  });

  it('groups a shared tag and orders within it by name', () => {
    const list = [
      guest({ first_name: 'Zoe', tag: 'Family' }),
      guest({ first_name: 'Adam', tag: 'Family' }),
      guest({ first_name: 'Mia', tag: 'Work' }),
    ];
    expect(order(list, 'tag')).toEqual(['Adam', 'Zoe', 'Mia']);
  });

  it('sorts by invite opens, treating a null count as never opened', () => {
    const list = [
      guest({ first_name: 'Twice', access_count: 2 }),
      guest({ first_name: 'Null', access_count: null }),
      guest({ first_name: 'Once', access_count: 1 }),
    ];
    expect(order(list, 'opened')).toEqual(['Null', 'Once', 'Twice']);
  });

  it('sorts by when the invite was sent, unsent last in both directions', () => {
    const list = [
      guest({ first_name: 'Unsent', invite_sent_at: null }),
      guest({ first_name: 'Later', invite_sent_at: '2026-08-09T00:00:00Z' }),
      guest({ first_name: 'Earlier', invite_sent_at: '2026-08-01T00:00:00Z' }),
    ];
    expect(order(list, 'sent')).toEqual(['Earlier', 'Later', 'Unsent']);
    expect(order(list, 'sent', 'desc')).toEqual(['Later', 'Earlier', 'Unsent']);
  });

  it('sorts dates chronologically', () => {
    const list = [
      guest({ first_name: 'Later', rsvp_responded_at: '2026-03-02T00:00:00Z' }),
      guest({ first_name: 'Earlier', rsvp_responded_at: '2026-01-09T00:00:00Z' }),
    ];
    // Text sorting would also get this right by luck; the point is that
    // '2026-01-09' vs '2026-3-2'-style values compare as instants.
    expect(order(list, 'responded')).toEqual(['Earlier', 'Later']);
  });

  it('keeps blank cells at the bottom in BOTH directions', () => {
    // Reversing a plain comparator would float every un-responded guest to the
    // top, burying the rows you actually sorted for.
    const list = [
      guest({ first_name: 'NoDate', rsvp_responded_at: null }),
      guest({ first_name: 'Later', rsvp_responded_at: '2026-03-02T00:00:00Z' }),
      guest({ first_name: 'Earlier', rsvp_responded_at: '2026-01-09T00:00:00Z' }),
    ];
    expect(order(list, 'responded')).toEqual(['Earlier', 'Later', 'NoDate']);
    expect(order(list, 'responded', 'desc')).toEqual(['Later', 'Earlier', 'NoDate']);
  });

  it('breaks ties by name so rows do not shuffle between reloads', () => {
    const list = [
      guest({ first_name: 'Zoe', party_size: 2 }),
      guest({ first_name: 'Adam', party_size: 2 }),
    ];
    expect(order(list, 'party')).toEqual(['Adam', 'Zoe']);
  });
});

describe('nextSort', () => {
  it('starts a new column ascending', () => {
    expect(nextSort(null, 'name')).toEqual({ key: 'name', direction: 'asc' });
    expect(nextSort({ key: 'party', direction: 'desc' }, 'name'))
      .toEqual({ key: 'name', direction: 'asc' });
  });

  it('cycles the active column asc → desc → off', () => {
    const asc = nextSort(null, 'name')!;
    const desc = nextSort(asc, 'name')!;
    expect(desc).toEqual({ key: 'name', direction: 'desc' });
    expect(nextSort(desc, 'name')).toBeNull();
  });
});

describe('parseStoredSort', () => {
  it('restores a valid saved sort', () => {
    expect(parseStoredSort('{"key":"tag","direction":"desc"}'))
      .toEqual({ key: 'tag', direction: 'desc' });
  });

  it('returns null when nothing is stored', () => {
    expect(parseStoredSort(null)).toBeNull();
    expect(parseStoredSort('')).toBeNull();
  });

  it('rejects a key that no longer exists', () => {
    // The real risk: columns have been added twice already, and a browser can
    // hold a retired key indefinitely. Sorting by nothing, silently, would be
    // far worse than falling back to unsorted.
    expect(parseStoredSort('{"key":"printed","direction":"asc"}')).toBeNull();
  });

  it('rejects a bad direction', () => {
    expect(parseStoredSort('{"key":"name","direction":"sideways"}')).toBeNull();
  });

  it('survives malformed or hostile storage without throwing', () => {
    for (const raw of ['not json', '[]', 'null', '{"key":null}', '"name"', '{}']) {
      expect(() => parseStoredSort(raw)).not.toThrow();
      expect(parseStoredSort(raw)).toBeNull();
    }
  });

  it('accepts every key the UI can actually produce', () => {
    // Guards the list drifting from the SortKey union as columns are added.
    for (const key of SORT_KEYS) {
      expect(parseStoredSort(JSON.stringify({ key, direction: 'asc' })))
        .toEqual({ key, direction: 'asc' });
    }
  });

  it('round-trips what the hook writes', () => {
    const saved = nextSort(null, 'opened')!;
    expect(parseStoredSort(JSON.stringify(saved))).toEqual(saved);
  });
});
