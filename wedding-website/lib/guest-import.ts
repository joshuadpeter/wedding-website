/**
 * Guest CSV import: parsing + validation.
 *
 * Pure functions (no DB / framework deps) so they can be unit-tested directly.
 * The admin runs this before importing to preview exactly which rows will land
 * and which will be skipped — previously invalid rows were silently dropped.
 *
 * `error`   → the row will NOT be imported.
 * `warning` → the row imports, but something was adjusted or looks suspect.
 */

export const MEMBER_SLOTS = 8;

export interface ParsedGuestRow {
  /** 1-based row number as it appears in the file, excluding the header. */
  rowNumber: number;
  firstName: string;
  lastName: string;
  partySize: number;
  email: string;
  ceremonyInvited: boolean;
  printedInvite: boolean;
  tag: string;
  rsvpDeadline: string;
  table: string;
  members: { firstName: string; lastName: string }[];
}

export interface RowIssue {
  level: 'error' | 'warning';
  message: string;
}

export interface ValidatedRow {
  row: ParsedGuestRow;
  issues: RowIssue[];
  /** True when the row has no errors and will be imported. */
  valid: boolean;
}

export interface ImportValidation {
  rows: ValidatedRow[];
  total: number;
  validCount: number;
  errorCount: number;
  warningCount: number;
  /** Table names in the file that don't exist yet (created on import). */
  newTables: string[];
}

/** Reads a column by any of its accepted header spellings. */
function col(row: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = row[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
}

const TRUTHY = ['yes', 'true', '1', 'y'];
const FALSY = ['no', 'false', '0', 'n', ''];

/** Maps one raw CSV record to a typed row. Never throws. */
export function parseGuestRow(raw: Record<string, unknown>, rowNumber: number): ParsedGuestRow {
  const members: { firstName: string; lastName: string }[] = [];
  for (let i = 1; i <= MEMBER_SLOTS; i++) {
    const mFirst = col(raw, `member_${i}_first_name`, `member_${i}_firstName`);
    const mLast = col(raw, `member_${i}_last_name`, `member_${i}_lastName`);
    if (mFirst) members.push({ firstName: mFirst, lastName: mLast });
  }

  const rawSize = col(raw, 'party_size', 'partySize', 'Party Size');
  const parsedSize = parseInt(rawSize, 10);

  return {
    rowNumber,
    firstName: col(raw, 'first_name', 'firstName', 'First Name'),
    lastName: col(raw, 'last_name', 'lastName', 'Last Name'),
    // 0 signals "unset/invalid" to the validator; the import defaults it to 1.
    partySize: Number.isFinite(parsedSize) && parsedSize > 0 ? parsedSize : (rawSize ? -1 : 0),
    email: col(raw, 'email', 'Email'),
    ceremonyInvited: TRUTHY.includes(col(raw, 'ceremony_invited', 'ceremonyInvited', 'Ceremony Invited').toLowerCase()),
    printedInvite: TRUTHY.includes(col(raw, 'printed_invite', 'printedInvite', 'Printed Invite').toLowerCase()),
    tag: col(raw, 'tag', 'Tag'),
    rsvpDeadline: col(raw, 'rsvp_deadline', 'rsvpDeadline', 'RSVP Deadline'),
    table: col(raw, 'table', 'Table'),
    members,
  };
}

/** Raw boolean-ish cell that is neither truthy nor falsy → worth warning about. */
function unrecognizedBool(raw: Record<string, unknown>, ...keys: string[]): string | null {
  const v = col(raw, ...keys).toLowerCase();
  if (v === '') return null;
  if (TRUTHY.includes(v) || FALSY.includes(v)) return null;
  return v;
}

/**
 * Validates parsed rows against each other and the existing guest list.
 *
 * @param existingNames  lowercase "first last" of guests already in the DB
 * @param existingTables lowercase table names already in the DB
 */
export function validateGuestImport(
  rawRows: Record<string, unknown>[],
  existingNames: Set<string> = new Set(),
  existingTables: Set<string> = new Set(),
): ImportValidation {
  const seenInFile = new Map<string, number>(); // full name → first row it appeared on
  const newTables = new Set<string>();

  const rows: ValidatedRow[] = rawRows.map((raw, i) => {
    const row = parseGuestRow(raw, i + 1);
    const issues: RowIssue[] = [];

    // ── Errors ──
    if (!row.firstName && !row.lastName) {
      issues.push({ level: 'error', message: 'Missing first and last name' });
    } else if (!row.firstName) {
      issues.push({ level: 'error', message: 'Missing first name' });
    } else if (!row.lastName) {
      issues.push({ level: 'error', message: 'Missing last name' });
    }

    if (row.partySize === -1) {
      issues.push({ level: 'error', message: 'Party size must be a whole number of 1 or more' });
    }

    // The headline check: party size must cover the primary guest + named members.
    const people = row.members.length + 1;
    if (row.partySize > 0 && row.partySize < people) {
      issues.push({
        level: 'error',
        message: `Party size ${row.partySize} is smaller than the ${people} people listed (guest + ${row.members.length} named member${row.members.length === 1 ? '' : 's'})`,
      });
    }

    const fullName = `${row.firstName} ${row.lastName}`.trim().toLowerCase();
    if (fullName) {
      const firstSeen = seenInFile.get(fullName);
      if (firstSeen !== undefined) {
        issues.push({ level: 'error', message: `Duplicate of row ${firstSeen} in this file` });
      } else {
        seenInFile.set(fullName, row.rowNumber);
      }
    }

    // ── Warnings ──
    if (fullName && existingNames.has(fullName)) {
      issues.push({ level: 'warning', message: 'A guest with this name already exists — a second invite will be created' });
    }

    if (row.partySize === 0) {
      issues.push({ level: 'warning', message: 'No party size given — defaults to 1' });
    }

    if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
      issues.push({ level: 'warning', message: `Email "${row.email}" doesn't look valid` });
    }

    if (row.rsvpDeadline && isNaN(new Date(row.rsvpDeadline).getTime())) {
      issues.push({ level: 'warning', message: `RSVP deadline "${row.rsvpDeadline}" isn't a recognised date — it will be ignored` });
    }

    const badCeremony = unrecognizedBool(raw, 'ceremony_invited', 'ceremonyInvited', 'Ceremony Invited');
    if (badCeremony) {
      issues.push({ level: 'warning', message: `Ceremony invited "${badCeremony}" not understood — treated as No` });
    }
    const badPrinted = unrecognizedBool(raw, 'printed_invite', 'printedInvite', 'Printed Invite');
    if (badPrinted) {
      issues.push({ level: 'warning', message: `Printed invite "${badPrinted}" not understood — treated as No` });
    }

    const valid = !issues.some(x => x.level === 'error');

    if (valid && row.table && !existingTables.has(row.table.toLowerCase())) {
      newTables.add(row.table);
      issues.push({ level: 'warning', message: `Table "${row.table}" will be created` });
    }

    return { row, issues, valid };
  });

  return {
    rows,
    total: rows.length,
    validCount: rows.filter(r => r.valid).length,
    errorCount: rows.filter(r => !r.valid).length,
    warningCount: rows.filter(r => r.valid && r.issues.length > 0).length,
    newTables: Array.from(newTables),
  };
}

/** The payload for `importGuests` — valid rows only, stripped of row numbers. */
export function toImportPayload(validation: ImportValidation) {
  return validation.rows
    .filter(r => r.valid)
    .map(({ row }) => ({
      firstName: row.firstName,
      lastName: row.lastName,
      partySize: row.partySize > 0 ? row.partySize : 1,
      email: row.email,
      ceremonyInvited: row.ceremonyInvited,
      printedInvite: row.printedInvite,
      tag: row.tag,
      rsvpDeadline: row.rsvpDeadline && !isNaN(new Date(row.rsvpDeadline).getTime()) ? row.rsvpDeadline : '',
      table: row.table,
      members: row.members,
    }));
}

/**
 * The blank CSV the admin downloads to fill in.
 *
 * Lives beside the parser deliberately: the headers here and the ones read by
 * `parseGuestRow` have to agree, and a test round-trips this output back
 * through `validateGuestImport` so they can't drift apart.
 */
export function buildImportTemplateCsv(): string {
  const memberHeaders: string[] = [];
  for (let i = 1; i <= MEMBER_SLOTS; i++) {
    memberHeaders.push(`member_${i}_first_name`, `member_${i}_last_name`);
  }

  const headers = [
    'first_name', 'last_name', 'email',
    'party_size', 'ceremony_invited', 'printed_invite', 'tag', 'rsvp_deadline', 'table',
    ...memberHeaders,
  ];

  const blanks = (n: number) => Array(n).fill('');
  const examples = [
    // A party of three with two named members.
    ['Jane', 'Smith', 'jane@example.com', '3', 'yes', 'no', 'Family', '2026-09-01', 'Table 1',
      'John', 'Smith', 'Mary', 'Smith', ...blanks((MEMBER_SLOTS - 2) * 2)],
    // A solo guest.
    ['Alex', 'Johnson', 'alex@example.com', '1', 'no', 'yes', 'Friend', '', '',
      ...blanks(MEMBER_SLOTS * 2)],
  ];

  return [headers, ...examples]
    .map(row => row.map(v => `"${v}"`).join(','))
    .join('\n');
}
