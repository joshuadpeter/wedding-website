'use client';

import { useState } from 'react';
import { updateGuest, type MemberInput } from '../actions';
import MemberEditor from './MemberEditor';
import styles from '../guests.module.css';
import type { GuestWithMembers, SeatTable, SeatAssignFn } from '../types';

/** Edit a guest: details, party members, seating and an admin RSVP override. */
export default function EditGuestModal({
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

