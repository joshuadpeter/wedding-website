import { describe, it, expect } from 'vitest';
import { validateGuestImport, parseGuestRow, toImportPayload } from '@/lib/guest-import';

const row = (over: Record<string, unknown> = {}) => ({
  first_name: 'Alex',
  last_name: 'Smith',
  party_size: '2',
  member_1_first_name: 'Jordan',
  member_1_last_name: 'Smith',
  ...over,
});

const errorsOf = (v: ReturnType<typeof validateGuestImport>, i = 0) =>
  v.rows[i].issues.filter(x => x.level === 'error').map(x => x.message);
const warningsOf = (v: ReturnType<typeof validateGuestImport>, i = 0) =>
  v.rows[i].issues.filter(x => x.level === 'warning').map(x => x.message);

describe('parseGuestRow', () => {
  it('reads snake_case, camelCase and Title Case headers', () => {
    expect(parseGuestRow({ first_name: 'A', last_name: 'B' }, 1).firstName).toBe('A');
    expect(parseGuestRow({ firstName: 'A', lastName: 'B' }, 1).lastName).toBe('B');
    expect(parseGuestRow({ 'First Name': 'A', 'Last Name': 'B' }, 1).firstName).toBe('A');
  });

  it('collects named party members and trims blanks', () => {
    const r = parseGuestRow(
      { first_name: 'A', last_name: 'B', member_1_first_name: 'C', member_2_first_name: '  ' },
      1,
    );
    expect(r.members).toEqual([{ firstName: 'C', lastName: '' }]);
  });
});

describe('validateGuestImport — errors (row is skipped)', () => {
  it('flags a party size smaller than the people listed', () => {
    // 1 guest + 3 named members = 4 people, but party_size says 2.
    const v = validateGuestImport([
      row({ party_size: '2', member_2_first_name: 'Sam', member_3_first_name: 'Riley' }),
    ]);
    expect(v.rows[0].valid).toBe(false);
    expect(errorsOf(v)[0]).toContain('Party size 2 is smaller than the 4 people listed');
  });

  it('accepts a party size that exactly fits', () => {
    const v = validateGuestImport([row({ party_size: '2' })]); // guest + 1 member
    expect(v.rows[0].valid).toBe(true);
    expect(errorsOf(v)).toHaveLength(0);
  });

  it('flags missing names', () => {
    expect(errorsOf(validateGuestImport([row({ first_name: '' })]))).toContain('Missing first name');
    expect(errorsOf(validateGuestImport([row({ last_name: '' })]))).toContain('Missing last name');
    expect(errorsOf(validateGuestImport([row({ first_name: '', last_name: '' })])))
      .toContain('Missing first and last name');
  });

  it('flags a non-numeric party size', () => {
    expect(errorsOf(validateGuestImport([row({ party_size: 'two' })])))
      .toContain('Party size must be a whole number of 1 or more');
  });

  it('flags duplicates within the file, keeping the first', () => {
    const v = validateGuestImport([row(), row()]);
    expect(v.rows[0].valid).toBe(true);
    expect(v.rows[1].valid).toBe(false);
    expect(errorsOf(v, 1)[0]).toContain('Duplicate of row 1');
  });
});

describe('validateGuestImport — warnings (row still imports)', () => {
  it('warns when the guest already exists', () => {
    const v = validateGuestImport([row()], new Set(['alex smith']));
    expect(v.rows[0].valid).toBe(true);
    expect(warningsOf(v)[0]).toContain('already exists');
  });

  it('warns on a missing party size and defaults it to 1', () => {
    const v = validateGuestImport([{ first_name: 'A', last_name: 'B' }]);
    expect(v.rows[0].valid).toBe(true);
    expect(warningsOf(v)).toContain('No party size given — defaults to 1');
    expect(toImportPayload(v)[0].partySize).toBe(1);
  });

  it('warns on a malformed email and an unparseable deadline', () => {
    const v = validateGuestImport([row({ email: 'not-an-email', rsvp_deadline: 'soon' })]);
    expect(v.rows[0].valid).toBe(true);
    expect(warningsOf(v).join(' ')).toContain("doesn't look valid");
    expect(warningsOf(v).join(' ')).toContain("isn't a recognised date");
    expect(toImportPayload(v)[0].rsvpDeadline).toBe(''); // dropped, not passed through
  });

  it('warns on unrecognised yes/no values', () => {
    const v = validateGuestImport([row({ ceremony_invited: 'maybe' })]);
    expect(warningsOf(v).join(' ')).toContain('not understood — treated as No');
  });

  it('warns when a table will be created, but not for an existing one', () => {
    const neu = validateGuestImport([row({ table: 'Table 9' })], new Set(), new Set(['table 1']));
    expect(warningsOf(neu).join(' ')).toContain('will be created');
    expect(neu.newTables).toEqual(['Table 9']);

    const existing = validateGuestImport([row({ table: 'Table 1' })], new Set(), new Set(['table 1']));
    expect(existing.newTables).toEqual([]);
  });
});

describe('summary + payload', () => {
  it('counts valid, error and warning rows', () => {
    const v = validateGuestImport([
      row(),                                  // clean
      row({ first_name: 'Pat', last_name: '' }), // error
      row({ first_name: 'Sam', email: 'bad' }),  // warning only
    ]);
    expect(v.total).toBe(3);
    expect(v.validCount).toBe(2);
    expect(v.errorCount).toBe(1);
    expect(v.warningCount).toBe(1);
  });

  it('payload contains only valid rows', () => {
    const v = validateGuestImport([row(), row({ first_name: '', last_name: '' })]);
    const payload = toImportPayload(v);
    expect(payload).toHaveLength(1);
    expect(payload[0].firstName).toBe('Alex');
    expect(payload[0].members).toEqual([{ firstName: 'Jordan', lastName: 'Smith' }]);
  });
});
