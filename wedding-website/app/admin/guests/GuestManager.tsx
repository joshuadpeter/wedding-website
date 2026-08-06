'use client';

import React, { useState, useRef, useEffect, useActionState } from 'react';
import { addGuest, deleteGuest, importGuests, updateGuest, type MemberInput } from './actions';
import { assignSeat, unassignSeat } from '../seating/actions';
import { validateGuestImport, toImportPayload, type ImportValidation } from '@/lib/guest-import';
import { computeGuestStats, StatsBar } from '../StatsBar';
import styles from './guests.module.css';
import type { Database } from '@/lib/database.types';

type GuestRow = Database['public']['Tables']['guests']['Row'];
type MemberRow = Database['public']['Tables']['guest_members']['Row'];

type GuestWithMembers = GuestRow & { guest_members: MemberRow[] };

type SeatTable = { id: string; name: string; capacity: number };
// Handler shared with the edit modal: assign/unassign a person to a table.
type SeatAssignFn = (personType: 'guest' | 'member', personId: string, tableId: string | null) => void;

// ─── Member Editor (shared by Add + Edit modals) ─────────────────────────────
function MemberEditor({
  members,
  onChange,
}: {
  members: MemberInput[];
  onChange: (members: MemberInput[]) => void;
}) {
  const update = (idx: number, field: keyof MemberInput, value: string) => {
    const updated = [...members];
    updated[idx] = { ...updated[idx], [field]: value };
    onChange(updated);
  };

  return (
    <div className={styles.membersSection}>
      <h3 className={styles.membersTitle}>Party Members</h3>
      <p className={styles.membersHint}>
        Optionally pre-fill names. Any blank slots allow the guest to enter names themselves when RSVPing.
      </p>
      {members.map((member, idx) => (
        <div key={idx} className={styles.memberRow}>
          <span className={styles.memberIndex}>{idx + 1}</span>
          <div className={styles.memberFields}>
            <input
              type="text"
              placeholder="First name"
              value={member.firstName}
              onChange={e => update(idx, 'firstName', e.target.value)}
              className={styles.memberInput}
            />
            <input
              type="text"
              placeholder="Last name"
              value={member.lastName || ''}
              onChange={e => update(idx, 'lastName', e.target.value)}
              className={styles.memberInput}
            />
            <input
              type="text"
              placeholder="Dietary notes (admin only)"
              value={member.dietaryRestrictions || ''}
              onChange={e => update(idx, 'dietaryRestrictions', e.target.value)}
              className={styles.memberInput}
            />
          </div>
          <button
            type="button"
            className={styles.memberRemoveBtn}
            onClick={() => onChange(members.filter((_, i) => i !== idx))}
            aria-label="Remove member"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}

// ─── Expandable Member Sub-Row ────────────────────────────────────────────────
function MemberSubRow({
  members,
  partySize,
  attendingCount,
  rsvpStatus,
}: {
  members: MemberRow[];
  partySize: number;
  attendingCount: number | null;
  rsvpStatus: string;
}) {
  const extraSlots = partySize - 1;

  // Generate rows for unnamed slots based on attending_count
  if (members.length === 0) {
    // How many extras attended? attending_count includes the primary guest, so subtract 1.
    const extrasAttending =
      rsvpStatus === 'attending'
        ? Math.max(0, (attendingCount ?? 0) - 1)
        : 0;

    const rows = Array.from({ length: extraSlots }, (_, i) => ({
      label: `Guest ${i + 1}`,
      attending: rsvpStatus === 'pending' ? null : i < extrasAttending,
    }));

    return (
      <tr className={styles.memberSubRow}>
        <td colSpan={9} className={styles.memberSubCell}>
          <table className={styles.memberTable}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Dietary Notes</th>
                <th>Attending</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  <td><em style={{ color: '#9ca3af' }}>{row.label}</em></td>
                  <td>—</td>
                  <td>
                    {row.attending === null
                      ? <span style={{ color: '#9ca3af', fontSize: '0.85rem' }}>—</span>
                      : row.attending
                      ? <span className={`${styles.statusBadge} ${styles.statusattending}`}>✓ Yes</span>
                      : <span className={`${styles.statusBadge} ${styles.statusdeclined}`}>✗ No</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </td>
      </tr>
    );
  }

  // Named members table
  return (
    <tr className={styles.memberSubRow}>
      <td colSpan={7} className={styles.memberSubCell}>
        <table className={styles.memberTable}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Dietary Notes</th>
              <th>Attending</th>
            </tr>
          </thead>
          <tbody>
            {members.map(m => (
              <tr key={m.id}>
                <td>{m.first_name} {m.last_name || ''}</td>
                <td>{m.dietary_restrictions || '—'}</td>
                <td>
                  {m.is_attending === null
                    ? <span style={{ color: '#9ca3af', fontSize: '0.85rem' }}>—</span>
                    : m.is_attending
                    ? <span className={`${styles.statusBadge} ${styles.statusattending}`}>✓ Yes</span>
                    : <span className={`${styles.statusBadge} ${styles.statusdeclined}`}>✗ No</span>
                  }
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </td>
    </tr>
  );
}

// ─── Edit Modal ────────────────────────────────────────────────────────────────
function EditModal({
  guest,
  onClose,
  seatingTables,
  seating,
  onAssignSeat,
}: {
  guest: GuestWithMembers;
  onClose: () => void;
  seatingTables: SeatTable[];
  seating: Record<string, string>;
  onAssignSeat: SeatAssignFn;
}) {
  const [firstName, setFirstName] = useState(guest.first_name);
  const [lastName, setLastName] = useState(guest.last_name);
  const [email, setEmail] = useState(guest.email || '');
  const [partySize, setPartySize] = useState(guest.party_size);
  const [ceremonyInvited, setCeremonyInvited] = useState(guest.ceremony_invited);
  // NULL (not yet answered) is treated as attending, matching the stats.
  const [attendingCeremony, setAttendingCeremony] = useState(guest.attending_ceremony !== false);
  const [printedInvite, setPrintedInvite] = useState(guest.printed_invite ?? false);
  const [tag, setTag] = useState(guest.tag || '');
  const [rsvpDeadline, setRsvpDeadline] = useState(
    guest.token_expires_at ? guest.token_expires_at.split('T')[0] : ''
  );
  const [members, setMembers] = useState<MemberInput[]>(() => {
    const dbMembers = guest.guest_members.map(m => ({
      id: m.id,
      firstName: m.first_name,
      lastName: m.last_name || '',
      dietaryRestrictions: m.dietary_restrictions || '',
      isAttending: m.is_attending ?? null,
    }));
    // Pad blank slots up to party_size - 1
    const slots = guest.party_size - 1;
    if (dbMembers.length < slots) {
      const blanks = Array.from(
        { length: slots - dbMembers.length },
        () => ({ firstName: '', lastName: '', dietaryRestrictions: '', isAttending: null as boolean | null })
      );
      return [...dbMembers, ...blanks];
    }
    return dbMembers;
  });
  const [rsvpStatus, setRsvpStatus] = useState<'pending' | 'attending' | 'declined'>(guest.rsvp_status as 'pending' | 'attending' | 'declined');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync member slots when party size changes
  const handlePartySizeChange = (newSize: number) => {
    setPartySize(newSize);
    const slots = newSize - 1; // Primary guest takes 1 slot
    if (slots <= 0) {
      setMembers([]);
    } else if (members.length < slots) {
      const toAdd = slots - members.length;
      setMembers([...members, ...Array.from({ length: toAdd }, () => ({ firstName: '', lastName: '', dietaryRestrictions: '' }))]);
    } else if (members.length > slots) {
      setMembers(members.slice(0, slots));
    }
  };

  const handleSave = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      setError('First name and last name are required.');
      return;
    }
    setIsSaving(true);
    setError(null);
    const result = await updateGuest(guest.id, {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      partySize,
      ceremonyInvited,
      attendingCeremony,
      printedInvite,
      tag: tag.trim() || undefined,
      rsvpDeadline: rsvpDeadline || undefined,
      rsvpStatus,
      members,
    });
    setIsSaving(false);
    if (result?.error) {
      setError(result.error);
    } else {
      onClose();
    }
  };

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modal} style={{ maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto' }}>
        <div className={styles.modalHeader}>
          <h2>Edit Guest</h2>
          <button className={styles.closeButton} onClick={onClose}>×</button>
        </div>
        <div className={styles.form}>
          <div className={styles.formRow}>
            <div className={styles.inputGroup}>
              <label>First Name</label>
              <input type="text" value={firstName} onChange={e => setFirstName(e.target.value)} required />
            </div>
            <div className={styles.inputGroup}>
              <label>Last Name</label>
              <input type="text" value={lastName} onChange={e => setLastName(e.target.value)} required />
            </div>
          </div>
          <div className={styles.formRow}>
            <div className={styles.inputGroup}>
              <label>Email (Optional)</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div className={styles.inputGroup}>
              <label>Party Size</label>
              <input
                type="number"
                min="1"
                value={partySize}
                onChange={e => handlePartySizeChange(parseInt(e.target.value, 10) || 1)}
              />
            </div>
          </div>
          <div className={styles.checkboxGroup}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={ceremonyInvited}
                onChange={e => setCeremonyInvited(e.target.checked)}
              />
              <span>Invited to ceremony</span>
            </label>
            <p className={styles.checkboxHint}>Leave unchecked for reception-only guests</p>
          </div>
          {ceremonyInvited && (
            <div className={styles.checkboxGroup}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={attendingCeremony}
                  onChange={e => setAttendingCeremony(e.target.checked)}
                />
                <span>Attending the ceremony</span>
              </label>
              <p className={styles.checkboxHint}>Their RSVP answer — untick if they&apos;re coming to the reception only</p>
            </div>
          )}
          <div className={styles.checkboxGroup}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={printedInvite}
                onChange={e => setPrintedInvite(e.target.checked)}
              />
              <span>Printed invite</span>
            </label>
            <p className={styles.checkboxHint}>Will receive a physical 5×7 printed invite</p>
          </div>
          <div className={styles.inputGroup} style={{ marginBottom: '1rem' }}>
            <label>Tag (Optional)</label>
            <input
              type="text"
              value={tag}
              onChange={e => setTag(e.target.value)}
              placeholder="e.g. Bride Party, Family, Friend"
              list="tagSuggestions"
            />
          </div>
          <div className={styles.inputGroup} style={{ marginBottom: '1rem' }}>
            <label>RSVP Deadline (Optional)</label>
            <input
              type="date"
              value={rsvpDeadline}
              onChange={e => setRsvpDeadline(e.target.value)}
            />
          </div>

          {partySize > 1 && (
            <MemberEditor members={members} onChange={setMembers} />
          )}

          {/* ── Seating (Phase 8) ───────────────────────── */}
          <div className={styles.seatingSection}>
            <h3 className={styles.rsvpSectionTitle}>Seating</h3>
            {seatingTables.length === 0 ? (
              <p className={styles.checkboxHint}>
                No tables yet. Create tables on the Seating page, then assign seats here or on the board.
              </p>
            ) : (
              <>
                <p className={styles.checkboxHint}>Assign this guest and their party to tables. Saves immediately.</p>
                {[
                  { type: 'guest' as const, id: guest.id, label: `${firstName} ${lastName}`.trim(), primary: true },
                  ...guest.guest_members.map(m => ({
                    type: 'member' as const, id: m.id,
                    label: `${m.first_name} ${m.last_name || ''}`.trim(), primary: false,
                  })),
                ].map(person => {
                  const key = `${person.type}:${person.id}`;
                  const current = seating[key] || '';
                  return (
                    <div key={key} className={styles.seatRow}>
                      <span className={styles.seatPerson}>
                        {person.label}
                        {person.primary && <span className={styles.seatPrimaryTag}>primary</span>}
                      </span>
                      <select
                        className={styles.seatSelect}
                        value={current}
                        onChange={e => onAssignSeat(person.type, person.id, e.target.value || null)}
                      >
                        <option value="">— Unassigned —</option>
                        {seatingTables.map(t => {
                          const occ = Object.values(seating).filter(v => v === t.id).length;
                          const isFull = occ >= t.capacity && current !== t.id;
                          return (
                            <option key={t.id} value={t.id} disabled={isFull}>
                              {t.name} ({occ}/{t.capacity}){isFull ? ' — full' : ''}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  );
                })}
              </>
            )}
          </div>

          {/* ── Admin RSVP Override ─────────────────────── */}
          <div className={styles.rsvpSection}>
            <h3 className={styles.rsvpSectionTitle}>RSVP Status (Admin Override)</h3>
            <p className={styles.checkboxHint}>Set the RSVP response on behalf of this guest.</p>
            <div className={styles.inputGroup}>
              <select
                value={rsvpStatus}
                onChange={e => setRsvpStatus(e.target.value as 'pending' | 'attending' | 'declined')}
                className={styles.rsvpSelect}
              >
                <option value="pending">⏳ Pending</option>
                <option value="attending">✅ Attending</option>
                <option value="declined">❌ Declined</option>
              </select>
            </div>

            {rsvpStatus === 'attending' && partySize > 1 && (
              <div className={styles.rsvpMemberList}>
                <p className={styles.rsvpMemberHint}>Select which party members are attending:</p>
                {members.map((member, idx) => (
                  <label key={idx} className={styles.rsvpMemberRow}>
                    <input
                      type="checkbox"
                      checked={member.isAttending === true}
                      onChange={e => {
                        const updated = [...members];
                        updated[idx] = { ...updated[idx], isAttending: e.target.checked };
                        setMembers(updated);
                      }}
                    />
                    <span className={member.isAttending ? '' : styles.rsvpMemberUnchecked}>
                      {member.firstName ? `${member.firstName} ${member.lastName || ''}`.trim() : `Guest ${idx + 1} (unnamed)`}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {error && <div className={styles.error}>{error}</div>}

          <div className={styles.modalActions}>
            <button type="button" className={styles.cancelButton} onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className={styles.submitButton}
              onClick={handleSave}
              disabled={isSaving}
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function GuestManager({
  initialGuests,
  baseUrl,
  seatingTables = [],
  initialSeating = {},
}: {
  initialGuests: GuestWithMembers[];
  baseUrl: string;
  seatingTables?: SeatTable[];
  initialSeating?: Record<string, string>;
}) {
  const [guests, setGuests] = useState(initialGuests);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingGuest, setEditingGuest] = useState<GuestWithMembers | null>(null);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [selectedGuestForQR, setSelectedGuestForQR] = useState<GuestRow | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  // CSV import preview — non-null while the confirmation modal is open.
  const [importPreview, setImportPreview] = useState<ImportValidation | null>(null);

  // Seating (Phase 8): personKey ("guest:<id>" | "member:<id>") → table_id.
  const [seating, setSeating] = useState<Record<string, string>>(initialSeating);
  const tableName = (id: string | undefined) => seatingTables.find(t => t.id === id)?.name;

  // Assign/unassign a person, optimistic with revert-on-error. Persists via the
  // shared seating server actions (same table used by the seating board).
  const handleAssignSeat: SeatAssignFn = async (personType, personId, tableId) => {
    const key = `${personType}:${personId}`;
    const prev = seating[key];
    setSeating(s => {
      const next = { ...s };
      if (tableId) next[key] = tableId; else delete next[key];
      return next;
    });
    const res = tableId
      ? await assignSeat(personType, personId, tableId)
      : await unassignSeat(personType, personId);
    if (res?.error) {
      setSeating(s => {
        const next = { ...s };
        if (prev) next[key] = prev; else delete next[key];
        return next;
      });
      alert(res.error);
    }
  };

  // Party-level seating summary for a guest row: the distinct table names for the
  // primary guest + their members. Returns null when nobody in the party is seated.
  const seatingSummary = (guest: GuestWithMembers): string | null => {
    const ids = [`guest:${guest.id}`, ...guest.guest_members.map(m => `member:${m.id}`)];
    const names = Array.from(new Set(
      ids.map(k => tableName(seating[k])).filter(Boolean) as string[]
    )).sort();
    return names.length ? names.join(', ') : null;
  };

  // Invite preview state
  const [selectedGuestForInvite, setSelectedGuestForInvite] = useState<GuestWithMembers | null>(null);
  const [invitePage, setInvitePage] = useState<1 | 2>(1);
  const [inviteDownloading, setInviteDownloading] = useState(false);

  // Phase 4b: Multi-selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteProgress, setBulkDeleteProgress] = useState<string | null>(null);

  // Phase 4c/4d: ZIP / PDF progress
  const [zipProgress, setZipProgress] = useState<string | null>(null);
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);

  // Phase 5a: Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'attending' | 'declined'>('all');
  const [ceremonyFilter, setCeremonyFilter] = useState<'all' | 'yes' | 'no'>('all');
  const [printedFilter, setPrintedFilter] = useState<'all' | 'yes' | 'no'>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');

  // Phase 5b: View toggle (persisted)
  const [compactView, setCompactView] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('guestTableView') === 'compact';
    }
    return false;
  });
  const toggleView = (compact: boolean) => {
    setCompactView(compact);
    localStorage.setItem('guestTableView', compact ? 'compact' : 'expanded');
  };

  // Add modal member state
  const [addPartySize, setAddPartySize] = useState(1);
  const [addMembers, setAddMembers] = useState<MemberInput[]>([]);

  const [addState, formAction, isPending] = useActionState(addGuest, null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setGuests(initialGuests);
    if (addState?.success) {
      setShowAddModal(false);
      setAddPartySize(1);
      setAddMembers([]);
    }
  }, [initialGuests, addState]);

  const handleAddPartySizeChange = (newSize: number) => {
    setAddPartySize(newSize);
    const slots = newSize - 1;
    if (slots <= 0) {
      setAddMembers([]);
    } else if (addMembers.length < slots) {
      const toAdd = slots - addMembers.length;
      setAddMembers([...addMembers, ...Array.from({ length: toAdd }, () => ({ firstName: '', lastName: '', dietaryRestrictions: '' }))]);
    } else if (addMembers.length > slots) {
      setAddMembers(addMembers.slice(0, slots));
    }
  };

  const toggleRow = (id: string) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exportCsv = async () => {
    const { default: Papa } = await import('papaparse');
    const csvData = guests.map(g => ({
      'First Name': g.first_name,
      'Last Name': g.last_name,
      'Email': g.email || '',
      'Party Size': g.party_size,
      'Ceremony Invited': g.ceremony_invited ? 'Yes' : 'No',
      'Printed Invite': g.printed_invite ? 'Yes' : 'No',
      'Tag': g.tag || '',
      'Table': seatingSummary(g) || '',
      'Status': g.rsvp_status,
      'Attending Count': g.attending_count || 0,
      'Message': g.message || '',
      'Link': `${baseUrl}/rsvp/${g.invite_token}`
    }));

    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'wedding_guest_list.csv');
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadTemplate = () => {
    const MEMBER_SLOTS = 8;
    const memberHeaders: string[] = [];
    for (let i = 1; i <= MEMBER_SLOTS; i++) {
      memberHeaders.push(`member_${i}_first_name`, `member_${i}_last_name`);
    }

    const headers = [
      'first_name', 'last_name', 'email',
      'party_size', 'ceremony_invited', 'printed_invite', 'tag', 'rsvp_deadline', 'table',
      ...memberHeaders,
    ];

    // Two example rows
    const examples = [
      [
        'Jane', 'Smith', 'jane@example.com',
        '3', 'yes', 'no', 'Family', '2026-09-01', 'Table 1',
        'John', 'Smith', 'Mary', 'Smith', '', '', '', '', '', '', '', '', '', '', '', '',
      ],
      [
        'Alex', 'Johnson', 'alex@example.com',
        '1', 'no', 'yes', 'Friend', '', '',
        ...Array(MEMBER_SLOTS * 2).fill(''),
      ],
    ];

    const csv = [headers, ...examples].map(row => row.map(v => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'guest_import_template.csv');
    link.click();
    URL.revokeObjectURL(url);
  };

  // Parse + validate the file, then show a preview. Nothing is written until
  // the admin confirms in the modal.
  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      const { default: Papa } = await import('papaparse');
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const existingNames = new Set(
            guests.map(g => `${g.first_name} ${g.last_name}`.trim().toLowerCase())
          );
          const existingTables = new Set(seatingTables.map(t => t.name.toLowerCase()));
          const validation = validateGuestImport(
            results.data as Record<string, unknown>[],
            existingNames,
            existingTables,
          );
          setIsImporting(false);
          e.target.value = '';

          if (validation.total === 0) {
            alert("That file has no data rows. Make sure it has 'first_name' and 'last_name' columns (or download the template).");
            return;
          }
          setImportPreview(validation);
        },
        error: (error) => {
          alert(`Failed to parse CSV: ${error.message}`);
          setIsImporting(false);
          e.target.value = '';
        }
      });
    } catch (err: any) {
      alert(`Unexpected error: ${err.message}`);
      setIsImporting(false);
      e.target.value = '';
    }
  };

  // Confirmed from the preview modal — imports the valid rows only.
  const confirmImport = async () => {
    if (!importPreview) return;
    const payload = toImportPayload(importPreview);
    if (payload.length === 0) return;
    setIsImporting(true);
    try {
      const res = await importGuests(payload);
      if (res?.error) {
        alert(res.error);
      } else {
        alert(`Successfully imported ${(res as any).importedCount ?? payload.length} guest(s)!`);
        setImportPreview(null);
      }
    } catch (err: any) {
      alert(`Error importing guests: ${err.message}`);
    } finally {
      setIsImporting(false);
    }
  };

  const generateQRCode = async (guest: GuestRow) => {
    try {
      const QRCode = await import('qrcode');
      const url = `${baseUrl}/rsvp/${guest.invite_token}`;
      const dataUrl = await QRCode.toDataURL(url, {
        width: 300,
        margin: 2,
        color: { dark: '#111827', light: '#ffffff' }
      });
      setQrCodeDataUrl(dataUrl);
      setSelectedGuestForQR(guest);
    } catch (err: any) {
      console.error(err);
      alert(`Failed to generate QR Code: ${err.message}`);
    }
  };

  const handleDelete = async (id: string) => {
    setIsDeleting(true);
    const res = await deleteGuest(id);
    if (res?.error) {
      alert(res.error);
    } else {
      setGuests(prev => prev.filter(g => g.id !== id));
      setSelectedIds(prev => { const next = new Set(prev); next.delete(id); return next; });
    }
    setIsDeleting(false);
    setConfirmDeleteId(null);
  };

  // Phase 4b: Bulk delete
  const handleBulkDelete = async () => {
    if (!confirm(`Delete ${selectedIds.size} guest(s)? This cannot be undone.`)) return;
    const ids = Array.from(selectedIds);
    for (let i = 0; i < ids.length; i++) {
      setBulkDeleteProgress(`Deleting ${i + 1} of ${ids.length}…`);
      const res = await deleteGuest(ids[i]);
      if (!res?.error) {
        setGuests(prev => prev.filter(g => g.id !== ids[i]));
      }
      // On error, leave the guest in the list and continue with the rest.
    }
    setBulkDeleteProgress(null);
    setSelectedIds(new Set());
  };

  // Phase 4b: Selection helpers
  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };
  const toggleSelectAll = () => {
    if (selectedIds.size === guests.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(guests.map(g => g.id)));
    }
  };

  // Phase 4c: ZIP download (operates on subset or all guests)
  const handleZipDownload = async (subset?: GuestWithMembers[]) => {
    const targets = subset || guests;
    if (targets.length === 0) return;
    setZipProgress('Preparing…');
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      for (let i = 0; i < targets.length; i++) {
        const guest = targets[i];
        setZipProgress(`${i + 1}/${targets.length}: ${guest.first_name}…`);
        for (const pg of [1, 2]) {
          const res = await fetch(`/api/invite/${guest.invite_token}/p${pg}`);
          if (!res.ok) continue;
          const blob = await res.blob();
          zip.file(`${guest.last_name}_${guest.first_name}_p${pg}.png`, blob);
        }
      }
      setZipProgress('Building ZIP…');
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `invites_${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setZipProgress(null);
    } catch (err: any) {
      alert(`ZIP download failed: ${err.message}`);
      setZipProgress(null);
    }
  };

  // Phase 4d: Print-ready PDF (operates on subset or all printed guests)
  const printedGuests = guests.filter(g => g.printed_invite);
  const handlePrintPdf = async (subset?: GuestWithMembers[]) => {
    const targets = subset || printedGuests;
    if (targets.length === 0) return;
    setPdfProgress('Preparing…');
    try {
      const { PDFDocument } = await import('pdf-lib');
      const pdf = PDFDocument.create();
      const pageWidth = 5 * 72;   // 5 inches = 360 points
      const pageHeight = 7 * 72;  // 7 inches = 504 points

      for (let i = 0; i < targets.length; i++) {
        const guest = targets[i];
        setPdfProgress(`${i + 1}/${targets.length}: ${guest.first_name}…`);
        for (const pg of [1, 2]) {
          const res = await fetch(`/api/invite/${guest.invite_token}/p${pg}`);
          if (!res.ok) continue;
          const imgBytes = new Uint8Array(await res.arrayBuffer());
          const pngImage = (await pdf).embedPng(imgBytes);
          const page = (await pdf).addPage([pageWidth, pageHeight]);
          page.drawImage(await pngImage, {
            x: 0, y: 0,
            width: pageWidth,
            height: pageHeight,
          });
        }
      }
      setPdfProgress('Building PDF…');
      const pdfBytes = await (await pdf).save();
      const blob = new Blob([pdfBytes as unknown as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `printed_invites_${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setPdfProgress(null);
    } catch (err: any) {
      alert(`PDF generation failed: ${err.message}`);
      setPdfProgress(null);
    }
  };

  // Phase 4a: Expiry date formatting
  const formatExpiry = (expiresAt: string | null) => {
    if (!expiresAt) return null;
    const d = new Date(expiresAt);
    const now = new Date();
    const isExpired = d < now;
    const diffDays = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const isUpcoming = !isExpired && diffDays <= 7;
    return {
      text: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      isExpired,
      isUpcoming,
    };
  };

  const attendingSummary = (guest: GuestWithMembers) => {
    const members = guest.guest_members;
    if (guest.rsvp_status !== 'attending') return null;
    if (members.length > 0) {
      // Named members: show how many confirmed yes (+ primary guest = +1)
      const yes = members.filter(m => m.is_attending === true).length;
      const total = guest.party_size;
      return `${yes + 1} / ${total} attending`;
    }
    // Legacy (no named members): fall back to stored attending_count
    if (guest.attending_count && guest.attending_count > 0) {
      return `${guest.attending_count} / ${guest.party_size} attending`;
    }
    return null;
  };

  // Phase 5a: Filtered guests
  const filteredGuests = guests.filter(g => {
    // Text search (name or email)
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const nameMatch = `${g.first_name} ${g.last_name}`.toLowerCase().includes(q);
      const emailMatch = g.email?.toLowerCase().includes(q);
      if (!nameMatch && !emailMatch) return false;
    }
    // Status filter
    if (statusFilter !== 'all' && g.rsvp_status !== statusFilter) return false;
    // Ceremony filter
    if (ceremonyFilter === 'yes' && !g.ceremony_invited) return false;
    if (ceremonyFilter === 'no' && g.ceremony_invited) return false;
    // Printed filter
    if (printedFilter === 'yes' && !g.printed_invite) return false;
    if (printedFilter === 'no' && g.printed_invite) return false;
    // Tag filter
    if (tagFilter !== 'all' && (g.tag || '') !== tagFilter) return false;
    return true;
  });

  // Compute unique tags for the filter dropdown
  const uniqueTags = Array.from(new Set(guests.map(g => g.tag).filter(Boolean) as string[])).sort();

  const hasActiveFilters = searchQuery || statusFilter !== 'all' || ceremonyFilter !== 'all' || printedFilter !== 'all' || tagFilter !== 'all';
  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setCeremonyFilter('all');
    setPrintedFilter('all');
    setTagFilter('all');
  };

  // Phase 5c: Summary stats (computed from ALL guests, not filtered)
  const stats = computeGuestStats(guests);

  return (
    <div>
      {/* Shared datalist for tag autocomplete */}
      <datalist id="tagSuggestions">
        {uniqueTags.map(t => <option key={t} value={t} />)}
      </datalist>

      {/* Phase 5c: Summary Stats Bar */}
      <StatsBar stats={stats} />

      <div className={styles.toolbar}>
        <div className={styles.toolbarRow}>
          <button className={styles.exportButton} onClick={exportCsv}>Export CSV</button>

          <button className={styles.templateButton} onClick={downloadTemplate} type="button">
            Download Template
          </button>

          <input
            type="file"
            id="csv-file-input"
            ref={fileInputRef}
            accept=".csv"
            onChange={handleImport}
            disabled={isImporting}
            className={styles.hiddenFileInput}
            tabIndex={-1}
          />
          <label
            htmlFor="csv-file-input"
            className={`${styles.importButton} ${isImporting ? styles.importButtonDisabled : ''}`}
            role="button"
          >
            {isImporting ? 'Importing...' : 'Import CSV'}
          </label>

          <button className={styles.addButton} onClick={() => setShowAddModal(true)}>
            + Add Guest
          </button>

          <span className={styles.toolbarDivider} />

          {/* Phase 4c: ZIP download (all guests) */}
          <button
            className={styles.zipBtn}
            disabled={!!zipProgress || guests.length === 0}
            onClick={() => handleZipDownload()}
          >
            {zipProgress || '📦 Download ZIP'}
          </button>

          {/* Phase 4d: Print-ready PDF (all printed guests) */}
          <button
            className={styles.printPdfBtn}
            disabled={!!pdfProgress || printedGuests.length === 0}
            onClick={() => handlePrintPdf()}
            title={printedGuests.length === 0 ? 'No guests flagged for printed invites' : `Generate PDF for ${printedGuests.length} printed invite(s)`}
          >
            {pdfProgress || `🖨️ Print PDF (${printedGuests.length})`}
          </button>
        </div>
      </div>

      {/* Phase 4b: Bulk action toolbar */}
      {selectedIds.size > 0 && (
        <div className={styles.bulkBar}>
          <span className={styles.bulkBarInfo}>
            {selectedIds.size} guest{selectedIds.size !== 1 ? 's' : ''} selected
          </span>
          <div className={styles.bulkBarActions}>
            <button
              className={styles.zipBtn}
              disabled={!!zipProgress}
              onClick={() => handleZipDownload(guests.filter(g => selectedIds.has(g.id)))}
              style={{ fontSize: '0.8rem', padding: '0.4rem 0.9rem' }}
            >
              {zipProgress || `📦 ZIP Selected (${selectedIds.size})`}
            </button>
            {(() => {
              const selectedPrinted = guests.filter(g => selectedIds.has(g.id) && g.printed_invite);
              return selectedPrinted.length > 0 && (
                <button
                  className={styles.printPdfBtn}
                  disabled={!!pdfProgress}
                  onClick={() => handlePrintPdf(selectedPrinted)}
                  style={{ fontSize: '0.8rem', padding: '0.4rem 0.9rem' }}
                >
                  {pdfProgress || `🖨️ PDF Selected (${selectedPrinted.length})`}
                </button>
              );
            })()}
            <button
              className={styles.bulkDeleteBtn}
              onClick={handleBulkDelete}
              disabled={!!bulkDeleteProgress}
            >
              {bulkDeleteProgress || `🗑️ Delete (${selectedIds.size})`}
            </button>
            <button
              className={styles.bulkDeselectBtn}
              onClick={() => setSelectedIds(new Set())}
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* Phase 5a: Search & Filter Bar */}
      <div className={styles.searchFilterBar}>
        <input
          type="text"
          className={styles.searchInput}
          placeholder="Search by name or email…"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
        <select className={styles.filterSelect} value={statusFilter} onChange={e => setStatusFilter(e.target.value as typeof statusFilter)}>
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="attending">Attending</option>
          <option value="declined">Declined</option>
        </select>
        <select className={styles.filterSelect} value={ceremonyFilter} onChange={e => setCeremonyFilter(e.target.value as typeof ceremonyFilter)}>
          <option value="all">All Ceremony</option>
          <option value="yes">Ceremony: Yes</option>
          <option value="no">Ceremony: No</option>
        </select>
        <select className={styles.filterSelect} value={printedFilter} onChange={e => setPrintedFilter(e.target.value as typeof printedFilter)}>
          <option value="all">All Invite Types</option>
          <option value="yes">Printed Only</option>
          <option value="no">Digital Only</option>
        </select>
        {uniqueTags.length > 0 && (
          <select className={styles.filterSelect} value={tagFilter} onChange={e => setTagFilter(e.target.value)}>
            <option value="all">All Tags</option>
            {uniqueTags.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        )}
        {hasActiveFilters && (
          <button className={styles.filterReset} onClick={resetFilters}>Clear Filters</button>
        )}

        {/* Phase 5b: View toggle */}
        <div className={styles.viewToggle}>
          <button
            className={`${styles.viewToggleBtn} ${!compactView ? styles.viewToggleBtnActive : ''}`}
            onClick={() => toggleView(false)}
            title="Expanded view"
          >
            ☰
          </button>
          <button
            className={`${styles.viewToggleBtn} ${compactView ? styles.viewToggleBtnActive : ''}`}
            onClick={() => toggleView(true)}
            title="Compact view"
          >
            ≡
          </button>
        </div>
        {hasActiveFilters && (
          <span style={{ fontSize: '0.78rem', color: '#6b7280' }}>
            Showing {filteredGuests.length} of {guests.length}
          </span>
        )}
      </div>

      <div className={styles.tableContainer}>
        <table className={`${styles.table} ${compactView ? styles.tableCompact : ''}`}>
          <thead>
            <tr>
              {/* Phase 4b: Select All checkbox */}
              <th className={styles.selectAllTh}>
                <input
                  type="checkbox"
                  className={styles.selectCheckbox}
                  checked={filteredGuests.length > 0 && filteredGuests.every(g => selectedIds.has(g.id))}
                  onChange={() => {
                    const allFiltered = filteredGuests.map(g => g.id);
                    const allSelected = allFiltered.every(id => selectedIds.has(id));
                    if (allSelected) {
                      setSelectedIds(prev => {
                        const next = new Set(prev);
                        allFiltered.forEach(id => next.delete(id));
                        return next;
                      });
                    } else {
                      setSelectedIds(prev => new Set([...prev, ...allFiltered]));
                    }
                  }}
                  aria-label="Select all visible guests"
                />
              </th>
              <th style={{ width: '2rem' }}></th>
              <th>Name</th>
              <th>Party</th>
              <th>Ceremony</th>
              <th>Status</th>
              {!compactView && <th>RSVP&apos;d At</th>}
              {!compactView && <th>RSVP By</th>}
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredGuests.map((guest) => {
              const expiry = formatExpiry(guest.token_expires_at);
              return (
              <React.Fragment key={guest.id}>
                <tr>
                  {/* Phase 4b: Row checkbox */}
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      className={styles.selectCheckbox}
                      checked={selectedIds.has(guest.id)}
                      onChange={() => toggleSelect(guest.id)}
                      aria-label={`Select ${guest.first_name} ${guest.last_name}`}
                    />
                  </td>
                  <td>
                    {guest.party_size > 1 && (
                      <button
                        className={styles.expandBtn}
                        onClick={() => toggleRow(guest.id)}
                        aria-label={expandedRows.has(guest.id) ? 'Collapse' : 'Expand'}
                      >
                        {expandedRows.has(guest.id) ? '▾' : '▸'}
                      </button>
                    )}
                  </td>
                  <td>
                    <div className={styles.guestName}>
                      {guest.first_name} {guest.last_name}
                      {guest.tag && <span className={styles.tagBadge}>{guest.tag}</span>}
                    </div>
                    <div className={styles.guestEmail}>{guest.email || 'No email provided'}</div>
                    {attendingSummary(guest) && (
                      <div className={styles.guestMemberSummary}>{attendingSummary(guest)}</div>
                    )}
                    {seatingSummary(guest) && (
                      <div className={styles.guestSeating}>🪑 {seatingSummary(guest)}</div>
                    )}
                  </td>
                  <td>{guest.party_size}</td>
                  <td>
                    {guest.ceremony_invited && guest.attending_ceremony === false ? (
                      <span className={`${styles.statusBadge} ${styles.statusdeclined}`} title="Invited to the ceremony but attending the reception only">
                        Reception only
                      </span>
                    ) : (
                      <span className={`${styles.statusBadge} ${guest.ceremony_invited ? styles.statusattending : styles.statuspending}`}>
                        {guest.ceremony_invited ? 'Yes' : 'No'}
                      </span>
                    )}
                  </td>
                  <td>
                    <span className={`${styles.statusBadge} ${styles['status' + guest.rsvp_status]}`}>
                      {guest.rsvp_status}
                    </span>
                  </td>
                  {!compactView && (
                  <td>
                    {guest.rsvp_responded_at
                      ? new Date(guest.rsvp_responded_at).toLocaleDateString()
                      : '-'}
                  </td>
                  )}
                  {!compactView && (
                  <td>
                    {expiry ? (
                      <span className={`${styles.expiryDate} ${expiry.isExpired ? styles.expiryExpired : expiry.isUpcoming ? styles.expiryUpcoming : ''}`}>
                        {expiry.text}
                      </span>
                    ) : '—'}
                  </td>
                  )}
                  <td className={styles.actions}>
                    <button className={styles.editButton} onClick={() => setEditingGuest(guest)} title="Edit Guest">
                      Edit
                    </button>
                    <button className={styles.qrButton} onClick={() => generateQRCode(guest)} title="View QR Code">
                      QR Code
                    </button>
                    <button className={styles.qrButton} onClick={() => { setSelectedGuestForInvite(guest); setInvitePage(1); }} title="View Invite">
                      🎨 Invite
                    </button>
                    {confirmDeleteId === guest.id ? (
                      <span className={styles.confirmDelete}>
                        <span className={styles.confirmDeleteText}>Sure?</span>
                        <button
                          className={styles.confirmYesBtn}
                          onClick={() => handleDelete(guest.id)}
                          disabled={isDeleting}
                        >
                          {isDeleting ? '…' : 'Yes'}
                        </button>
                        <button
                          className={styles.confirmNoBtn}
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isDeleting}
                        >
                          No
                        </button>
                      </span>
                    ) : (
                      <button
                        className={styles.deleteButton}
                        onClick={() => setConfirmDeleteId(guest.id)}
                        title="Delete Guest"
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
                {expandedRows.has(guest.id) && (
                  <MemberSubRow
                    key={`${guest.id}-members`}
                    members={guest.guest_members}
                    partySize={guest.party_size}
                    attendingCount={guest.attending_count}
                    rsvpStatus={guest.rsvp_status}
                  />
                )}
              </React.Fragment>
            );
            })}
            {filteredGuests.length === 0 && (
              <tr>
                <td colSpan={compactView ? 7 : 9} className={styles.emptyState}>
                  {hasActiveFilters
                    ? 'No guests match your filters.'
                    : 'No guests added yet. Click "Add Guest" to start.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ── Add Guest Modal ──────────────────────────────── */}
      {showAddModal && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal} style={{ maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className={styles.modalHeader}>
              <h2>Add New Guest</h2>
              <button className={styles.closeButton} onClick={() => setShowAddModal(false)}>×</button>
            </div>
            <form action={formAction} className={styles.form}>
              {/* Hidden members JSON */}
              <input type="hidden" name="members" value={JSON.stringify(addMembers)} />

              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label htmlFor="firstName">First Name</label>
                  <input type="text" id="firstName" name="firstName" required />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="lastName">Last Name</label>
                  <input type="text" id="lastName" name="lastName" required />
                </div>
              </div>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label htmlFor="email">Email (Optional)</label>
                  <input type="email" id="email" name="email" />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="partySize">Party Size (including them)</label>
                  <input
                    type="number"
                    id="partySize"
                    name="partySize"
                    min="1"
                    value={addPartySize}
                    onChange={e => handleAddPartySizeChange(parseInt(e.target.value, 10) || 1)}
                    required
                  />
                </div>
              </div>

              <div className={styles.checkboxGroup}>
                <label htmlFor="ceremonyInvited" className={styles.checkboxLabel}>
                  <input type="checkbox" id="ceremonyInvited" name="ceremonyInvited" />
                  <span>Invited to ceremony</span>
                </label>
                <p className={styles.checkboxHint}>Leave unchecked for reception-only guests</p>
              </div>

              <div className={styles.checkboxGroup}>
                <label htmlFor="printedInvite" className={styles.checkboxLabel}>
                  <input type="checkbox" id="printedInvite" name="printedInvite" />
                  <span>Printed invite</span>
                </label>
                <p className={styles.checkboxHint}>Will receive a physical 5×7 printed invite</p>
              </div>

              <div className={styles.inputGroup} style={{ marginBottom: '1rem' }}>
                <label htmlFor="tag">Tag (Optional)</label>
                <input type="text" id="tag" name="tag" placeholder="e.g. Bride Party, Family, Friend" list="tagSuggestions" />
              </div>

              <div className={styles.inputGroup} style={{ marginBottom: '1rem' }}>
                <label htmlFor="rsvpDeadline">RSVP Deadline (Optional)</label>
                <input type="date" id="rsvpDeadline" name="rsvpDeadline" />
                <p className={styles.checkboxHint}>Guest cannot RSVP &quot;Yes&quot; after this date</p>
              </div>

              {addPartySize > 1 && (
                <MemberEditor members={addMembers} onChange={setAddMembers} />
              )}

              {addState?.error && (
                <div className={styles.error}>{addState.error}</div>
              )}

              <div className={styles.modalActions}>
                <button type="button" className={styles.cancelButton} onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.submitButton} disabled={isPending}>
                  {isPending ? 'Adding...' : 'Add Guest'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── CSV Import Preview ───────────────────────────── */}
      {importPreview && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal} style={{ maxWidth: '760px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className={styles.modalHeader}>
              <h2>Review Import</h2>
              <button className={styles.closeButton} onClick={() => setImportPreview(null)}>×</button>
            </div>

            {/* .form supplies the modal's body padding (matches the other modals) */}
            <div className={styles.form}>
            <div className={styles.importSummary}>
              <div className={`${styles.importStat} ${styles.importStatOk}`}>
                <span className={styles.importStatValue}>{importPreview.validCount}</span>
                <span className={styles.importStatLabel}>Will import</span>
              </div>
              <div className={`${styles.importStat} ${importPreview.errorCount > 0 ? styles.importStatErr : ''}`}>
                <span className={styles.importStatValue}>{importPreview.errorCount}</span>
                <span className={styles.importStatLabel}>Will be skipped</span>
              </div>
              <div className={`${styles.importStat} ${importPreview.warningCount > 0 ? styles.importStatWarn : ''}`}>
                <span className={styles.importStatValue}>{importPreview.warningCount}</span>
                <span className={styles.importStatLabel}>With warnings</span>
              </div>
              <div className={styles.importStat}>
                <span className={styles.importStatValue}>{importPreview.total}</span>
                <span className={styles.importStatLabel}>Rows in file</span>
              </div>
            </div>

            {importPreview.errorCount > 0 && (
              <p className={styles.importNote}>
                Rows with errors are skipped — the rest still import. Fix them in your file and re-import if you need them.
              </p>
            )}

            <div className={styles.importRows}>
              {importPreview.rows.map(({ row, issues, valid }) => {
                const name = `${row.firstName} ${row.lastName}`.trim() || '(no name)';
                if (valid && issues.length === 0) return null; // clean rows need no detail
                return (
                  <div key={row.rowNumber} className={`${styles.importRow} ${valid ? styles.importRowWarn : styles.importRowErr}`}>
                    <div className={styles.importRowHead}>
                      <span className={styles.importRowNum}>Row {row.rowNumber}</span>
                      <span className={styles.importRowName}>{name}</span>
                      <span className={valid ? styles.importBadgeWarn : styles.importBadgeErr}>
                        {valid ? 'Imports with warnings' : 'Skipped'}
                      </span>
                    </div>
                    <ul className={styles.importIssues}>
                      {issues.map((issue, i) => (
                        <li key={i} className={issue.level === 'error' ? styles.importIssueErr : styles.importIssueWarn}>
                          {issue.level === 'error' ? '✕' : '⚠'} {issue.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
              {importPreview.rows.every(r => r.valid && r.issues.length === 0) && (
                <p className={styles.importAllGood}>
                  ✓ All {importPreview.total} rows look good — nothing to fix.
                </p>
              )}
            </div>

            <div className={styles.modalActions}>
              <button className={styles.cancelButton} onClick={() => setImportPreview(null)} disabled={isImporting}>
                Cancel
              </button>
              <button
                className={styles.submitButton}
                onClick={confirmImport}
                disabled={isImporting || importPreview.validCount === 0}
              >
                {isImporting
                  ? 'Importing…'
                  : importPreview.validCount === 0
                  ? 'Nothing to import'
                  : `Import ${importPreview.validCount} guest${importPreview.validCount === 1 ? '' : 's'}`}
              </button>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Guest Modal ─────────────────────────────── */}
      {editingGuest && (
        <EditModal
          guest={editingGuest}
          onClose={() => setEditingGuest(null)}
          seatingTables={seatingTables}
          seating={seating}
          onAssignSeat={handleAssignSeat}
        />
      )}

      {/* ── QR Code Modal ────────────────────────────────── */}
      {selectedGuestForQR && (
        <div className={styles.modalOverlay} onClick={() => setSelectedGuestForQR(null)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()} style={{ textAlign: 'center', width: 'auto' }}>
            <div className={styles.modalHeader}>
              <h2>Invitation for {selectedGuestForQR.first_name}</h2>
              <button className={styles.closeButton} onClick={() => setSelectedGuestForQR(null)}>×</button>
            </div>
            <div className={styles.qrContainer}>
              {qrCodeDataUrl && <img src={qrCodeDataUrl} alt="QR Code" className={styles.qrImage} />}
              <p className={styles.qrHelpText}>Scan this code to RSVP</p>
              <div className={styles.linkContainer}>
                <input
                  type="text"
                  readOnly
                  value={`${baseUrl}/rsvp/${selectedGuestForQR.invite_token}`}
                  className={styles.linkInput}
                  onClick={e => e.currentTarget.select()}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Invite Preview Modal ────────────────────────── */}
      {selectedGuestForInvite && (
        <div className={styles.modalOverlay} onClick={() => setSelectedGuestForInvite(null)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()} style={{ maxWidth: '520px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className={styles.modalHeader}>
              <h2>Invite Preview — {selectedGuestForInvite.first_name} {selectedGuestForInvite.last_name}</h2>
              <button className={styles.closeButton} onClick={() => setSelectedGuestForInvite(null)}>×</button>
            </div>
            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              {/* Page toggle */}
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className={invitePage === 1 ? styles.submitButton : styles.cancelButton}
                  style={{ padding: '6px 16px', fontSize: '13px' }}
                  onClick={() => setInvitePage(1)}
                >
                  Page 1 — Front
                </button>
                <button
                  className={invitePage === 2 ? styles.submitButton : styles.cancelButton}
                  style={{ padding: '6px 16px', fontSize: '13px' }}
                  onClick={() => setInvitePage(2)}
                >
                  Page 2 — Back
                </button>
              </div>

              {/* Preview image */}
              <div style={{ width: '100%', borderRadius: '8px', overflow: 'hidden', border: '1px solid #e5e7eb' }}>
                <img
                  src={`/api/invite/${selectedGuestForInvite.invite_token}/p${invitePage}`}
                  alt={`Invite page ${invitePage}`}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                />
              </div>

              {/* Download buttons */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  className={styles.submitButton}
                  disabled={inviteDownloading}
                  onClick={async () => {
                    setInviteDownloading(true);
                    try {
                      const res = await fetch(`/api/invite/${selectedGuestForInvite.invite_token}/p${invitePage}`);
                      if (!res.ok) throw new Error(`Server returned ${res.status}`);
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${selectedGuestForInvite.last_name}_invite_p${invitePage}.png`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                    } catch (err: any) {
                      alert(`Download failed: ${err.message}`);
                    }
                    setInviteDownloading(false);
                  }}
                >
                  {inviteDownloading ? 'Downloading…' : `Download Page ${invitePage}`}
                </button>
                <button
                  className={styles.submitButton}
                  disabled={inviteDownloading}
                  style={{ background: '#6366f1' }}
                  onClick={async () => {
                    setInviteDownloading(true);
                    try {
                      for (const pg of [1, 2]) {
                        const res = await fetch(`/api/invite/${selectedGuestForInvite.invite_token}/p${pg}`);
                        if (!res.ok) throw new Error(`Server returned ${res.status}`);
                        const blob = await res.blob();
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${selectedGuestForInvite.last_name}_invite_p${pg}.png`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                      }
                    } catch (err: any) {
                      alert(`Download failed: ${err.message}`);
                    }
                    setInviteDownloading(false);
                  }}
                >
                  {inviteDownloading ? 'Downloading…' : 'Download Both Pages'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
