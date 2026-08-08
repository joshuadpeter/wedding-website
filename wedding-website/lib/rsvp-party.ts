/**
 * Party-answer rules for the RSVP form.
 *
 * Each member is answered Yes, No, or not at all — `null` meaning the guest
 * hasn't said. That third state is the whole point: with a checkbox, "didn't
 * notice the section" and "nobody else is coming" were indistinguishable, and
 * a party of four could be silently recorded as one.
 *
 * Pure and exported so the rules can be unit-tested away from the form.
 */

/** Yes, No, or not answered yet. */
export type PartyAnswer = boolean | null;

export interface PartyMemberAnswer {
  isAttending: PartyAnswer;
  /** Whether the guest may type this person's name — their own entries only. */
  isEditable: boolean;
  firstName: string;
}

export interface PartySummary {
  /** Headcount including the primary guest, capped at the party allowance. */
  attendingTotal: number;
  /** Indices still unanswered — these block submission. */
  unanswered: number[];
  /** Indices the guest may name, answered Yes, but left blank. */
  missingNames: number[];
  /** Everyone answered, and every answer was No. */
  noneAttending: boolean;
  /** Nothing left to fix — safe to submit (bar the solo confirmation). */
  isComplete: boolean;
}

export function summariseParty(
  members: PartyMemberAnswer[],
  partySize: number,
): PartySummary {
  const unanswered: number[] = [];
  const missingNames: number[] = [];
  let yesCount = 0;

  members.forEach((m, idx) => {
    if (m.isAttending === null) {
      unanswered.push(idx);
      return;
    }
    if (!m.isAttending) return;

    yesCount++;
    // Anyone the guest names themselves needs an actual name — otherwise they
    // can't be seated or catered for. This covers both a fresh blank slot and
    // an earlier entry they've come back and cleared.
    if (m.isEditable && !m.firstName.trim()) missingNames.push(idx);
  });

  return {
    // Mirrors the server's cap in app/rsvp/[token]/actions.ts so the number the
    // guest sees is the number that gets stored.
    attendingTotal: Math.min(1 + yesCount, Math.max(partySize, 1)),
    unanswered,
    missingNames,
    noneAttending: members.length > 0 && unanswered.length === 0 && yesCount === 0,
    isComplete: unanswered.length === 0 && missingNames.length === 0,
  };
}
