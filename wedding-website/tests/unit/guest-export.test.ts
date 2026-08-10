import { describe, it, expect } from 'vitest';
import Papa from 'papaparse';
import { buildGuestExportRows, buildFullGuestExportRows } from '@/lib/guest-export';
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
      'Attending Count', 'Invite Sent', 'Opened', 'Message', 'Link',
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

  it('reports when the invite was sent, as a sortable date', () => {
    const sent = buildGuestExportRows([guest({ invite_sent_at: '2026-08-09T14:23:00Z' })], opts)[0];
    const unsent = buildGuestExportRows([guest({ invite_sent_at: null })], opts)[0];
    expect(sent['Invite Sent']).toBe('2026-08-09');
    expect(unsent['Invite Sent']).toBe('');
  });

  it('reports the invite-open count, treating null as never opened', () => {
    expect(buildGuestExportRows([guest({ access_count: 3 })], opts)[0].Opened).toBe(3);
    expect(buildGuestExportRows([guest({ access_count: null })], opts)[0].Opened).toBe(0);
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

/* ── Full per-person export ─────────────────────────────────────────────── */

const member = (over: Record<string, unknown> = {}) => ({
  id: 'm1', guest_id: 'g1', first_name: 'John', last_name: 'Smith',
  dietary_restrictions: null, is_attending: true, is_active: true,
  added_by_guest: false, sort_order: 0, created_at: '',
  ...over,
}) as any;

const withMembers = (g: Record<string, unknown>, members: unknown[] = []) =>
  guest({ ...g, guest_members: members });

const fullOpts = { baseUrl: 'https://wed.example', tableFor: () => null };

describe('buildFullGuestExportRows', () => {
  it('emits a row per person, not per invitation', () => {
    // The whole point: a party of 3 was previously a single line.
    const rows = buildFullGuestExportRows(
      [withMembers({ party_size: 3 }, [member(), member({ id: 'm2', first_name: 'Mary' })])],
      fullOpts,
    );
    expect(rows).toHaveLength(3);
    expect(rows.map(r => r.Type)).toEqual(['Primary', 'Party member', 'Party member']);
  });

  it('names the primary guest on every member row', () => {
    const rows = buildFullGuestExportRows([withMembers({ party_size: 2 }, [member()])], fullOpts);
    expect(rows[0]['Primary Guest']).toBe('');
    expect(rows[1]['Primary Guest']).toBe('Alex Smith');
  });

  it('fills unnamed slots so the row count matches the party size', () => {
    // Otherwise the export reproduces the very undercount it exists to fix.
    const rows = buildFullGuestExportRows([withMembers({ party_size: 4 }, [member()])], fullOpts);
    expect(rows).toHaveLength(4);
    expect(rows.map(r => r.Type)).toEqual(['Primary', 'Party member', 'Unnamed slot', 'Unnamed slot']);
    expect(rows[2]['First Name']).toBe('Guest 2');
    expect(rows[3]['First Name']).toBe('Guest 3');
  });

  it('produces exactly one row for a solo guest', () => {
    const rows = buildFullGuestExportRows([withMembers({ party_size: 1 }, [])], fullOpts);
    expect(rows).toHaveLength(1);
    expect(rows[0].Type).toBe('Primary');
  });

  it('repeats party-level columns on every row so sorting stays meaningful', () => {
    const rows = buildFullGuestExportRows(
      [withMembers({ party_size: 2, tag: 'Family', invite_sent_at: '2026-08-09T00:00:00Z' }, [member()])],
      fullOpts,
    );
    for (const r of rows) {
      expect(r.Tag).toBe('Family');
      expect(r['Party Size']).toBe(2);
      expect(r['Invite Sent']).toBe('2026-08-09');
    }
  });

  it('resolves the table per person, since a member can sit apart from their host', () => {
    const rows = buildFullGuestExportRows(
      [withMembers({ party_size: 2 }, [member()])],
      { ...fullOpts, tableFor: (kind) => (kind === 'guest' ? 'Table 1' : 'Table 9') },
    );
    expect(rows[0].Table).toBe('Table 1');
    expect(rows[1].Table).toBe('Table 9');
  });

  it('takes attendance from the member, not the party', () => {
    const rows = buildFullGuestExportRows(
      [withMembers({ party_size: 3, rsvp_status: 'attending' }, [
        member({ is_attending: false }),
        member({ id: 'm2', is_attending: null }),
      ])],
      fullOpts,
    );
    expect(rows.map(r => r.Attending)).toEqual(['Yes', 'No', '']);
  });

  it('leaves contact details and the RSVP link blank on member rows', () => {
    // They belong to the invitation; repeating them would imply the member has
    // their own link, which they do not.
    const rows = buildFullGuestExportRows([withMembers({ party_size: 2 }, [member()])], fullOpts);
    expect(rows[0].Link).toBe('https://wed.example/rsvp/tok-1');
    expect(rows[1].Link).toBe('');
    expect(rows[1].Email).toBe('');
  });

  it('skips soft-deleted members but still fills their slot', () => {
    const rows = buildFullGuestExportRows(
      [withMembers({ party_size: 2 }, [member({ is_active: false })])],
      fullOpts,
    );
    expect(rows.map(r => r.Type)).toEqual(['Primary', 'Unnamed slot']);
  });
});
