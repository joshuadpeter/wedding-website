import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Papa from 'papaparse';
import { validateGuestImport, toImportPayload } from '@/lib/guest-import';

/**
 * Parses the sample CSVs in tests/fixtures/csv through the same parser the
 * admin UI uses, so the fixtures stay honest: if a validation rule changes,
 * these break and the sample files get updated with it.
 *
 * The same files can be imported by hand via Admin → Guest Management → Import
 * CSV to exercise the review modal.
 */
function loadFixture(name: string) {
  const path = fileURLToPath(new URL(`../fixtures/csv/${name}`, import.meta.url));
  const csv = readFileSync(path, 'utf8');
  const result = Papa.parse<Record<string, unknown>>(csv, { header: true, skipEmptyLines: true });
  return result.data;
}

describe('fixture: guests-valid.csv', () => {
  const v = validateGuestImport(loadFixture('guests-valid.csv'), new Set(), new Set(['table 1', 'table 2']));

  it('every row imports with no issues at all', () => {
    expect(v.total).toBe(3);
    expect(v.validCount).toBe(3);
    expect(v.errorCount).toBe(0);
    expect(v.warningCount).toBe(0);
  });

  it('parses party members and fields correctly', () => {
    const payload = toImportPayload(v);
    expect(payload[0]).toMatchObject({
      firstName: 'Alex', lastName: 'Smith', partySize: 3,
      ceremonyInvited: true, printedInvite: false, tag: 'Family', table: 'Table 1',
    });
    expect(payload[0].members).toEqual([
      { firstName: 'Jordan', lastName: 'Smith' },
      { firstName: 'Sam', lastName: 'Smith' },
    ]);
    expect(payload[1].members).toEqual([]); // solo guest
  });
});

describe('fixture: guests-mixed.csv', () => {
  const v = validateGuestImport(loadFixture('guests-mixed.csv'));
  const msgs = (rowNumber: number) =>
    v.rows.find(r => r.row.rowNumber === rowNumber)!.issues.map(i => i.message).join(' | ');

  it('summarises 10 rows as 6 importable, 4 skipped, 5 with warnings', () => {
    expect(v.total).toBe(10);
    expect(v.validCount).toBe(6);
    expect(v.errorCount).toBe(4);
    expect(v.warningCount).toBe(5);
  });

  it('row 1 is clean', () => {
    expect(v.rows[0].valid).toBe(true);
    expect(v.rows[0].issues).toHaveLength(0);
  });

  it('catches each error case', () => {
    expect(msgs(2)).toContain('Missing first name');
    expect(msgs(3)).toContain('Party size 2 is smaller than the 3 people listed');
    expect(msgs(4)).toContain('Duplicate of row 1');
    expect(msgs(5)).toContain('Party size must be a whole number');
    [2, 3, 4, 5].forEach(n => {
      expect(v.rows.find(r => r.row.rowNumber === n)!.valid).toBe(false);
    });
  });

  it('catches each warning case without blocking the row', () => {
    expect(msgs(6)).toContain("doesn't look valid");           // bad email
    expect(msgs(7)).toContain("isn't a recognised date");      // bad deadline
    expect(msgs(8)).toContain('not understood — treated as No'); // ceremony_invited: maybe
    expect(msgs(9)).toContain('will be created');              // new table
    expect(msgs(10)).toContain('defaults to 1');               // no party size
    [6, 7, 8, 9, 10].forEach(n => {
      expect(v.rows.find(r => r.row.rowNumber === n)!.valid).toBe(true);
    });
  });

  it('only the valid rows reach the import payload', () => {
    const payload = toImportPayload(v);
    expect(payload).toHaveLength(6);
    expect(payload.map(p => p.firstName)).toEqual(['Alex', 'Erin', 'Finn', 'Gita', 'Hana', 'Ivan']);
    expect(payload.find(p => p.firstName === 'Finn')!.rsvpDeadline).toBe(''); // bad date dropped
    expect(payload.find(p => p.firstName === 'Ivan')!.partySize).toBe(1);     // defaulted
  });

  it('reports the new table it would create', () => {
    expect(v.newTables).toEqual(['Table 42']);
  });
});

describe('fixture: guests-all-errors.csv', () => {
  const v = validateGuestImport(loadFixture('guests-all-errors.csv'));

  it('leaves nothing to import', () => {
    expect(v.total).toBe(2);
    expect(v.validCount).toBe(0);
    expect(v.errorCount).toBe(2);
    expect(toImportPayload(v)).toHaveLength(0);
  });
});
