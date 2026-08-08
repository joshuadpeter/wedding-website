import { describe, it, expect } from 'vitest';
import { summariseParty, type PartyMemberAnswer } from '@/lib/rsvp-party';

/** Someone the couple named — read-only to the guest. */
const named = (isAttending: boolean | null): PartyMemberAnswer =>
  ({ isAttending, isEditable: false, firstName: 'Jordan' });
/** A slot the guest fills in, or an earlier entry of theirs they can still edit. */
const blank = (isAttending: boolean | null, firstName = ''): PartyMemberAnswer =>
  ({ isAttending, isEditable: true, firstName });

describe('summariseParty', () => {
  it('counts the primary guest plus every Yes', () => {
    const s = summariseParty([named(true), named(true), named(false)], 4);
    expect(s.attendingTotal).toBe(3);
    expect(s.isComplete).toBe(true);
    expect(s.noneAttending).toBe(false);
  });

  it('flags unanswered members and refuses to be complete', () => {
    const s = summariseParty([named(true), named(null), named(null)], 4);
    expect(s.unanswered).toEqual([1, 2]);
    expect(s.isComplete).toBe(false);
  });

  it('does not count an unanswered member as attending', () => {
    // The original bug in a sentence: silence must never be read as "no".
    // It blocks the form instead.
    const s = summariseParty([named(null), named(null), named(null)], 4);
    expect(s.attendingTotal).toBe(1);
    expect(s.noneAttending).toBe(false); // unanswered, not "nobody's coming"
    expect(s.isComplete).toBe(false);
  });

  it('reports noneAttending only once everyone has actually said No', () => {
    expect(summariseParty([named(false), named(false)], 3).noneAttending).toBe(true);
    // One still unanswered — we don't yet know it's a solo attendance.
    expect(summariseParty([named(false), named(null)], 3).noneAttending).toBe(false);
  });

  it('requires a name for an editable member answered Yes', () => {
    const s = summariseParty([blank(true), named(true)], 3);
    expect(s.missingNames).toEqual([0]);
    expect(s.isComplete).toBe(false);
  });

  it('accepts a blank slot once named, and ignores whitespace', () => {
    expect(summariseParty([blank(true, 'Sam')], 2).isComplete).toBe(true);
    expect(summariseParty([blank(true, '   ')], 2).missingNames).toEqual([0]);
  });

  it('does not ask for a name on an editable member answered No', () => {
    const s = summariseParty([blank(false)], 2);
    expect(s.missingNames).toEqual([]);
    expect(s.isComplete).toBe(true);
  });

  it('re-flags a previously named guest whose name has been cleared', () => {
    // The edit path: they named this person last time, came back, and wiped it.
    const s = summariseParty([blank(true, '')], 2);
    expect(s.missingNames).toEqual([0]);
    expect(s.isComplete).toBe(false);
  });

  it('never asks for a name on a member the couple entered', () => {
    // A read-only member always has a name already; the guest cannot blank it.
    expect(summariseParty([named(true)], 2).missingNames).toEqual([]);
  });

  it('caps the total at the party allowance', () => {
    // Mirrors the server's Math.min so the number shown is the number stored.
    const s = summariseParty([named(true), named(true), named(true)], 2);
    expect(s.attendingTotal).toBe(2);
  });

  it('handles a solo guest with no members at all', () => {
    const s = summariseParty([], 1);
    expect(s.attendingTotal).toBe(1);
    expect(s.noneAttending).toBe(false);
    expect(s.isComplete).toBe(true);
  });
});
