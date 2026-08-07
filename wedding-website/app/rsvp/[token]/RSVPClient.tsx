'use client';

import { useActionState, useState, useEffect } from 'react';
import Link from 'next/link';
import { submitRSVP } from './actions';
import styles from './rsvp.module.css';
import type { Database } from '@/lib/database.types';
import { safeHttpsUrl } from '@/lib/safe-url';
import { RSVP_CONTENT_DEFAULTS } from '@/lib/settings-defaults';

// Only the fields the RSVP form actually renders — internal/admin fields
// (tag, table_assignment, access_count, email, …) are stripped server-side
// and must never be added back to this payload.
type GuestRow = Pick<
  Database['public']['Tables']['guests']['Row'],
  'first_name' | 'last_name' | 'party_size' | 'rsvp_status' | 'attending_count' | 'message' | 'token_expires_at' | 'attending_ceremony'
>;
type MemberRow = Pick<
  Database['public']['Tables']['guest_members']['Row'],
  'id' | 'first_name' | 'last_name' | 'is_attending'
>;

interface MemberState {
  id?: string;          // Undefined for blank (new) slots
  firstName: string;
  lastName: string;
  isAttending: boolean;
  isNew: boolean;       // True = blank slot that guest is filling in
}

interface RSVPContentConfig {
  greeting: string;
  acceptLabel: string;
  declineLabel: string;
  messagePlaceholder: string;
  thankYouTitle: string;
  thankYouBody: string;
  submitLabel: string;
  declineTitle: string;
  declineBody: string;
  attendingQuestion: string;
  ceremonyQuestion: string;
  ceremonyHint: string;
  ceremonyYesLabel: string;
  ceremonyNoLabel: string;
  partyTitle: string;
  partyHint: string;
  soloMessage: string;
}

interface GiftingInfo {
  heading: string;
  message: string;
  paymentLink: string;
  showOnDecline?: boolean;
}

interface SeatingInfo {
  assignments: { name: string; table: string }[];
  sameTable: string | null; // set when the whole attending party shares one table
}

interface RSVPClientProps {
  guest: GuestRow;
  members: MemberRow[];
  token: string;
  ceremonyInvited: boolean;
  ceremonyTime: string;
  receptionTime: string;
  venueName: string;
  weddingDate: string;
  rsvpExpired: boolean;
  expiryMessage: string;
  rsvpContent?: RSVPContentConfig;
  giftingInfo?: GiftingInfo | null;
  backgroundUrl?: string;
  seatingInfo?: SeatingInfo | null;
}

export default function RSVPClient({
  guest,
  members,
  token,
  ceremonyInvited,
  ceremonyTime,
  receptionTime,
  venueName,
  weddingDate,
  rsvpExpired,
  expiryMessage,
  rsvpContent: rsvpContentProp,
  giftingInfo,
  backgroundUrl,
  seatingInfo,
}: RSVPClientProps) {
  // Merge provided content with shared defaults so old data still works
  const rc: RSVPContentConfig = {
    ...RSVP_CONTENT_DEFAULTS,
    ...rsvpContentProp,
  };
  const guestFullName = `${guest.first_name} ${guest.last_name}`;
  const guestFirstName = guest.first_name;

  // The admin "RSVP Deadline" field is saved to token_expires_at (end-of-day UTC).
  // rsvp_deadline is a separate column that is not currently written by any action.
  const deadlineFormatted = guest.token_expires_at
    ? (() => {
        try {
          // token_expires_at is stored as an ISO timestamp (e.g. 2026-09-30T23:59:59Z)
          // We only display the date part, formatted in the user's locale.
          return new Date(guest.token_expires_at as string).toLocaleDateString('en-GB', {
            day: 'numeric', month: 'long', year: 'numeric',
          });
        } catch { return null; }
      })()
    : null;
  const [state, formAction, isPending] = useActionState(submitRSVP, null);
  const [attending, setAttending] = useState(guest.rsvp_status === 'attending');
  // Ceremony attendance (whole party). Defaults to yes; only asked of
  // ceremony-invited guests who are attending.
  const [attendingCeremony, setAttendingCeremony] = useState(guest.attending_ceremony !== false);
  const [isEditing, setIsEditing] = useState(guest.rsvp_status === 'pending');

  // Background image style (configurable via admin settings)
  const containerStyle = backgroundUrl
    ? {
        backgroundImage: `url(${backgroundUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed' as const,
      }
    : undefined;

  // Initialise member state: pre-filled members + blank slots for remaining party size
  const initMembers = (): MemberState[] => {
    const result: MemberState[] = members.map(m => ({
      id: m.id,
      firstName: m.first_name,
      lastName: m.last_name || '',
      // Default to previous response if exists, otherwise unchecked (false)
      // so the guest must actively confirm each person
      isAttending: m.is_attending ?? false,
      isNew: false,
    }));
    // Fill remaining blank slots — unchecked by default
    const blankCount = (guest.party_size - 1) - members.length;
    for (let i = 0; i < blankCount; i++) {
      result.push({ firstName: '', lastName: '', isAttending: false, isNew: true });
    }
    return result;
  };

  const [memberStates, setMemberStates] = useState<MemberState[]>(initMembers);
  const [memberErrors, setMemberErrors] = useState<Record<number, string>>({});

  useEffect(() => {
    if (state?.success) {
      setIsEditing(false);
    }
  }, [state]);

  const updateMember = (idx: number, field: keyof MemberState, value: string | boolean) => {
    setMemberStates(prev => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: value };
      return updated;
    });
    // Clear error for this member when they type or toggle
    setMemberErrors(prev => {
      if (prev[idx]) {
        const next = { ...prev };
        delete next[idx];
        return next;
      }
      return prev;
    });
  };

  // Serialise member data for the hidden form field
  const membersDataJson = JSON.stringify(
    memberStates.map(m => ({
      id: m.id,
      firstName: m.firstName,
      lastName: m.lastName,
      isAttending: m.isAttending,
    }))
  );

  const hasPartyMembers = guest.party_size > 1;

  // ── EXPIRED VIEW ──────────────────────────────────────────
  // `!state?.success` so that after declining here we fall through to the
  // confirmation view rather than re-showing this screen (the guest prop still
  // reads 'pending' until the server revalidates).
  if (rsvpExpired && guest.rsvp_status === 'pending' && !state?.success) {
    return (
      <main className={styles.container} style={containerStyle}>
        <div className={styles.card}>
          <div className={styles.header}>
            <p className={styles.subtitle}>RSVP Closed</p>
            <h1 className={styles.title}>Deadline Passed</h1>
          </div>
          <div className={styles.expiredMessage}>
            <div className={styles.expiredIcon}>⏰</div>
            <p>{expiryMessage}</p>
          </div>

          {/* Accepting is closed, but a guest who never replied can still send
              regrets — the server allows declining after the deadline, and
              otherwise they'd be stuck at "pending" with no way to tell us. */}
          <form action={formAction} className={styles.buttonRow}>
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="rsvpStatus" value="declined" />
            <button type="submit" className={styles.button} disabled={isPending}>
              {isPending ? 'Sending…' : rc.declineLabel}
            </button>
            {/* No ?t= token: the deadline has passed, so this visitor shouldn't
                get the invite-only event, schedule and venue details. */}
            <Link href="/" className={styles.homeLink}>
              View Website
            </Link>
          </form>
        </div>
      </main>
    );
  }

  // ── SUCCESS VIEW ──────────────────────────────────────────────────
  if (state?.success && !isEditing) {
    const declined = state.rsvpStatus === 'declined';
    return (
      <main className={styles.container} style={containerStyle}>
        <div className={styles.card}>
          <div className={styles.successMessage}>
            <div className={styles.successIcon}>{declined ? '💐' : '🎉'}</div>
            <h2>
              {declined
                ? rc.declineTitle.replace('{name}', guestFirstName)
                : rc.thankYouTitle.replace('{name}', guestFirstName)}
            </h2>
            <p>{declined ? rc.declineBody : rc.thankYouBody}</p>
            <div className={styles.buttonRow}>
              <button type="button" onClick={() => setIsEditing(true)} className={styles.homeLink}>
                Edit Response
              </button>
              <Link href={`/?t=${token}`} className={styles.button}>
                View Website
              </Link>
            </div>
          </div>
          {/* Show the guest their table once seating is visible (attending only) */}
          {!declined && seatingInfo && <SeatingBlock info={seatingInfo} styles={styles} />}
          {/* Show gifting info when attending, or when declined but showOnDecline is enabled */}
          {giftingInfo && (!declined || giftingInfo.showOnDecline) && <GiftingBlock info={giftingInfo} styles={styles} />}
        </div>
      </main>
    );
  }

  // ── ALREADY RESPONDED VIEW ────────────────────────────────
  if (!isEditing && guest.rsvp_status !== 'pending') {
    return (
      <main className={styles.container} style={containerStyle}>
        <div className={styles.card}>
          <div className={styles.header}>
            <p className={styles.subtitle}>Your Response</p>
            <h1 className={styles.title}>
              {guest.rsvp_status === 'attending' ? 'Attending' : 'Declined'}
            </h1>
          </div>

          <div className={styles.responseDetails}>
            <p><strong>Name:</strong> {guest.first_name} {guest.last_name}</p>
            {guest.rsvp_status === 'attending' && guest.party_size > 1 && (
              <p>
                <strong>Attending:</strong>{' '}
                {(guest.attending_count && guest.attending_count > 0)
                  ? `${guest.attending_count} of ${guest.party_size}`
                  : `${guest.party_size} of ${guest.party_size}`}
              </p>
            )}
            {/* Named members summary */}
            {members.length > 0 && guest.rsvp_status === 'attending' && (
              <div className={styles.memberSummary}>
                {members.map(m => (
                  <div key={m.id} className={styles.memberSummaryRow}>
                    <span>{m.first_name} {m.last_name || ''}</span>
                    <span className={m.is_attending ? styles.memberYes : styles.memberNo}>
                      {m.is_attending ? '✓ Attending' : '✗ Not attending'}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {guest.rsvp_status === 'attending' && seatingInfo && <SeatingBlock info={seatingInfo} styles={styles} />}
            {deadlineFormatted && (
              <p className={styles.deadlineBadge} style={{ marginBlockStart: 'var(--space-sm)' }}>
                📅 RSVP by {deadlineFormatted}
              </p>
            )}
            <hr className={styles.responseDivider} />
            {weddingDate && <p className={styles.responseDate}>{weddingDate}</p>}
            {ceremonyInvited ? (
              <p>Ceremony begins at {ceremonyTime}</p>
            ) : (
              <p>Reception begins at {receptionTime}</p>
            )}
            <p>{venueName}</p>
          </div>

          <div className={styles.buttonRow}>
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className={styles.homeLink}
            >
              Update RSVP
            </button>
            <Link href={`/?t=${token}`} className={styles.button}>
              View Website
            </Link>
          </div>
          {giftingInfo && <GiftingBlock info={giftingInfo} styles={styles} />}
        </div>
      </main>
    );
  }

  // ── EDIT MODE (Form) ──────────────────────────────────────
  const canAttend = !rsvpExpired;

  return (
    <main className={styles.container} style={containerStyle}>
      <div className={styles.card}>
        <div className={styles.header}>
          <p className={styles.subtitle}>You&apos;re Invited</p>
          <h1 className={styles.title}>RSVP</h1>
        </div>

        <p className={styles.greeting}>
          {rc.greeting.replace('{name}', guestFullName)}
        </p>

        {deadlineFormatted && (
          <p className={styles.deadlineBadge}>
            📅 Please RSVP by {deadlineFormatted}
          </p>
        )}

        {rsvpExpired && (
          <div className={styles.expiredBanner}>
            ⏰ The RSVP deadline has passed. You may update your response to decline, but new acceptances are no longer available.
          </div>
        )}

        <form action={formAction} className={styles.form}>
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="membersData" value={membersDataJson} />

          {/* Client-side validation for blank member names */}
          <input type="hidden" name="_validate" value="" onInvalid={e => e.preventDefault()} />

          {/* Attendance Selection */}
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>{rc.attendingQuestion}</h3>
            <div className={styles.radioGroup}>
              <input
                type="radio"
                id="attending-yes"
                name="rsvpStatus"
                value="attending"
                className={styles.radioInput}
                onChange={() => setAttending(true)}
                defaultChecked={guest.rsvp_status === 'attending'}
                disabled={!canAttend}
                required
              />
              <label htmlFor="attending-yes" className={`${styles.radioLabel} ${!canAttend ? styles.radioDisabled : ''}`}>
                {rc.acceptLabel} {!canAttend && '(deadline passed)'}
              </label>

              <input
                type="radio"
                id="attending-no"
                name="rsvpStatus"
                value="declined"
                className={styles.radioInput}
                onChange={() => setAttending(false)}
                defaultChecked={guest.rsvp_status === 'declined'}
                required
              />
              <label htmlFor="attending-no" className={styles.radioLabel}>
                {rc.declineLabel}
              </label>
            </div>
          </div>

          {/* Ceremony attendance — only for ceremony-invited parties who are attending */}
          {attending && ceremonyInvited && (
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>{rc.ceremonyQuestion}</h3>
              {rc.ceremonyHint && <p className={styles.sectionHint}>{rc.ceremonyHint}</p>}
              <div className={styles.radioGroup}>
                <input
                  type="radio"
                  id="ceremony-yes"
                  name="attendingCeremony"
                  value="yes"
                  className={styles.radioInput}
                  checked={attendingCeremony}
                  onChange={() => setAttendingCeremony(true)}
                />
                <label htmlFor="ceremony-yes" className={`${styles.radioLabel} ${styles.radioLabelCompact}`}>
                  {rc.ceremonyYesLabel}
                </label>

                <input
                  type="radio"
                  id="ceremony-no"
                  name="attendingCeremony"
                  value="no"
                  className={styles.radioInput}
                  checked={!attendingCeremony}
                  onChange={() => setAttendingCeremony(false)}
                />
                <label htmlFor="ceremony-no" className={`${styles.radioLabel} ${styles.radioLabelCompact}`}>
                  {rc.ceremonyNoLabel}
                </label>
              </div>
            </div>
          )}

          {/* Solo guest message — shown when attending with no party members */}
          {attending && !hasPartyMembers && rc.soloMessage && (
            <div className={styles.soloMessage}>
              <p>{rc.soloMessage}</p>
            </div>
          )}

          {/* Party Members Checklist — only shown when attending */}
          {attending && hasPartyMembers && (
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>{rc.partyTitle}</h3>
              <p className={styles.sectionHint}>{rc.partyHint}</p>
              <div className={styles.memberList}>
                {memberStates.map((member, idx) => (
                  <div key={idx} className={styles.memberItemWrapper}>
                    <div className={styles.memberItem}>
                      <input
                        type="checkbox"
                        id={`member-${idx}`}
                        checked={member.isAttending}
                        onChange={e => updateMember(idx, 'isAttending', e.target.checked)}
                        className={styles.memberCheckbox}
                      />
                      {member.isNew ? (
                        // Blank slot — guest fills in name
                        <div className={styles.memberBlankFields}>
                          <input
                            type="text"
                            placeholder="First name"
                            value={member.firstName}
                            onChange={e => updateMember(idx, 'firstName', e.target.value)}
                            className={`${styles.memberNameInput} ${memberErrors[idx] ? styles.memberNameInputError : ''}`}
                            disabled={!member.isAttending}
                          />
                          <input
                            type="text"
                            placeholder="Last name"
                            value={member.lastName}
                            onChange={e => updateMember(idx, 'lastName', e.target.value)}
                            className={styles.memberNameInput}
                            disabled={!member.isAttending}
                          />
                        </div>
                      ) : (
                        // Pre-filled name — read-only label
                        <label htmlFor={`member-${idx}`} className={`${styles.memberLabel} ${!member.isAttending ? styles.memberLabelUnchecked : ''}`}>
                          {member.firstName} {member.lastName}
                        </label>
                      )}
                    </div>
                    {memberErrors[idx] && (
                      <p className={styles.memberNameError}>{memberErrors[idx]}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Message for the Couple */}
          <div className={styles.section}>
            <label htmlFor="message" className={styles.sectionTitle}>
              Message for the Couple (Optional)
            </label>
            <textarea
              id="message"
              name="message"
              className={styles.textarea}
              placeholder={rc.messagePlaceholder}
              defaultValue={guest.message || ''}
            />
          </div>

          {state?.error && (
            <div className={styles.errorText}>{state.error}</div>
          )}

          <div className={styles.formButtonRow}>
            {guest.rsvp_status !== 'pending' && (
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className={styles.homeLink}
                disabled={isPending}
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className={styles.button}
              disabled={isPending}
              onClick={(e) => {
                // Validate blank member names before submit
                if (attending && hasPartyMembers) {
                  const errors: Record<number, string> = {};
                  memberStates.forEach((m, idx) => {
                    if (m.isNew && m.isAttending && !m.firstName.trim()) {
                      errors[idx] = 'Please enter a name so we can add your guest to the table arrangements.';
                    }
                  });
                  if (Object.keys(errors).length > 0) {
                    e.preventDefault();
                    setMemberErrors(errors);
                    return;
                  }
                }
                setMemberErrors({});
              }}
            >
              {isPending ? 'Submitting...' : rc.submitLabel}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
/* ── Gifting block — reused inside success and already-responded cards ── */
type StylesMap = Record<string, string>;

function SeatingBlock({ info, styles }: { info: SeatingInfo; styles: StylesMap }) {
  return (
    <>
      <hr className={styles.seatingDivider} />
      <div className={styles.seatingContent}>
        <div className={styles.seatingIcon}>🪑</div>
        <h3 className={styles.seatingHeading}>{info.sameTable ? 'Your Table' : 'Your Seats'}</h3>
        {info.sameTable ? (
          <p className={styles.seatingTable}>{info.sameTable}</p>
        ) : (
          <div className={styles.seatingList}>
            {info.assignments.map((a, i) => (
              <div key={i} className={styles.seatingRow}>
                <span>{a.name}</span>
                <span className={styles.seatingTableName}>{a.table}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function GiftingBlock({ info, styles }: { info: { heading: string; message: string; paymentLink: string }; styles: StylesMap }) {
  return (
    <>
      <hr className={styles.giftingDivider} />
      <div className={styles.giftingContent}>
        <div className={styles.giftingIcon}>🎁</div>
        <h3 className={styles.giftingHeading}>{info.heading}</h3>
        <div className={styles.giftingMessage}>
          {info.message.split('\n').map((line: string, i: number) =>
            line.trim() ? <p key={i}>{line}</p> : <br key={i} />
          )}
        </div>
        {safeHttpsUrl(info.paymentLink) && (
          <a href={safeHttpsUrl(info.paymentLink)} className={styles.giftingButton} target="_blank" rel="noopener noreferrer">
            Give a Gift
          </a>
        )}
      </div>
    </>
  );
}
