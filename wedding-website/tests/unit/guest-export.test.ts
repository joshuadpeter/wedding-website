import { describe, it, expect } from 'vitest';
import Papa from 'papaparse';
import { buildGuestExportRows } from '@/lib/guest-export';
import { buildImportTemplateCsv, validateGuestImport, toImportPayload } from '@/lib/guest-import';

const guest = (over: Record<string, unknown> = {}) => ({
  id: 'g1', invite_token: 'tok-1',
  first_name: 'Alex', last_name: 'Smith', email: 'alex@example.com',
  phone: null, party_name: null, party_size: 2,
  rsvp_status: 'attending', attending_count: 2,
  dietary_restrictions: null, message: 'Excited!', table_assignment: null,
  invite_sent_at: null, rsvp_responded_at: null, token_expires_at: null,
  access_count: 0, last_accessed_at: null,
  ceremony_invited: true, attending_ceremony: null,
  printed_invite: false, tag: 'Family', is_active: true, created_at: '',
  ...over,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
}) as any;

const opts = { baseUrl: 'https://wed.example', tableFor: () => 'Table 3' };

describe('buildGuestExportRows', () => {
  it('emits the expected columns', () => {
    const [row] = buildGuestExportRows([guest()], opts);
    expect(Object.keys(row)).toEqual([
      'First Name', 'Last Name', 'Email', 'Party Size', 'Ceremony Invited',
      'Attending Ceremony', 'Printed Invite', 'Tag', 'Table', 'Status',
      'Attending Count', 'Message', 'Link',
    ]);
  });

  it('builds the guest RSVP link from the base URL and token', () => {
    const [row] = buildGuestExportRows([guest()], opts);
    expect(row.Link).toBe('https://wed.example/rsvp/tok-1');
  });

  it('renders booleans as Yes/No and nulls as empty strings', () => {
    const [row] = buildGuestExportRows([guest({ email: null, tag: null, message: null })], opts);
    expect(row['Ceremony Invited']).toBe('Yes');
    expect(row['Printed Invite']).toBe('No');
    expect(row.Email).toBe('');
    expect(row.Tag).toBe('');
    expect(row.Message).toBe('');
  });

  it('distinguishes reception-only from attending the ceremony', () => {
    const yes = buildGuestExportRows([guest({ attending_ceremony: true })], opts)[0];
    const no = buildGuestExportRows([guest({ attending_ceremony: false })], opts)[0];
    // Not ceremony-invited at all → the column is blank, not a misleading "No".
    const na = buildGuestExportRows([guest({ ceremony_invited: false })], opts)[0];
    expect(yes['Attending Ceremony']).toBe('Yes');
    expect(no['Attending Ceremony']).toContain('reception only');
    expect(na['Attending Ceremony']).toBe('');
  });

  it('takes the table from the injected resolver', () => {
    const [row] = buildGuestExportRows([guest()], { ...opts, tableFor: () => null });
    expect(row.Table).toBe('');
  });
});

describe('import template', () => {
  it('round-trips: the downloaded template imports cleanly', () => {
    // Guards the real risk — template headers drifting from what the parser
    // reads, which would silently produce "missing name" errors for everyone.
    const csv = buildImportTemplateCsv();
    const parsed = Papa.parse<Record<string, unknown>>(csv, {
      header: true, skipEmptyLines: true,
    });
    const validation = validateGuestImport(parsed.data);

    expect(validation.total).toBe(2);
    expect(validation.errorCount).toBe(0);
    expect(validation.validCount).toBe(2);
  });

  it('its example rows parse into the values they depict', () => {
    const parsed = Papa.parse<Record<string, unknown>>(buildImportTemplateCsv(), {
      header: true, skipEmptyLines: true,
    });
    const [family, solo] = toImportPayload(validateGuestImport(parsed.data));

    expect(family).toMatchObject({ firstName: 'Jane', partySize: 3, ceremonyInvited: true, table: 'Table 1' });
    expect(family.members).toEqual([
      { firstName: 'John', lastName: 'Smith' },
      { firstName: 'Mary', lastName: 'Smith' },
    ]);
    expect(solo).toMatchObject({ firstName: 'Alex', partySize: 1, printedInvite: true });
    expect(solo.members).toEqual([]);
  });
});
