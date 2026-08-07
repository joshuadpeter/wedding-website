'use client';

import { type MemberInput } from '../actions';
import styles from '../guests.module.css';

/** Editable list of named party members. Shared by the Add and Edit modals. */
export default function MemberEditor({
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
