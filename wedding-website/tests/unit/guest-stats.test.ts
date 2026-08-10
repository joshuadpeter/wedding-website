import { describe, it, expect } from 'vitest';
import { computeGuestStats } from '@/app/admin/StatsBar';

const g = (over: Record<string, unknown> = {}) => ({
  rsvp_status: 'pending', party_size: 1,
  ceremony_invited: true, attending_ceremony: null,
  guest_members: [],
  ...over,
}) as any;

const m = (is_attending: boolean | null) => ({ is_attending, is_active: true });

describe('computeGuestStats', () => {
  it('separates invitations from people invited', () => {
    // The bug this fixes: "Total Guests" showed 2 for a household of 6.
    const stats = computeGuestStats([g({ party_size: 4 }), g({ party_size: 2 })]);
    expect(stats.total).toBe(2);     // invitations
    expect(stats.invited).toBe(6);   // people
  });

  it('counts the party allowance, not just named members', () => {
    // Most parties have unnamed slots — counting members would under-report.
    const stats = computeGuestStats([g({ party_size: 5, guest_members: [m(true)] })]);
    expect(stats.invited).toBe(5);
  });

  it('treats a missing party size as one person', () => {
    expect(computeGuestStats([g({ party_size: null })]).invited).toBe(1);
    expect(computeGuestStats([g({ party_size: 0 })]).invited).toBe(1);
  });

  it('still counts replies per invitation, not per head', () => {
    const stats = computeGuestStats([
      g({ rsvp_status: 'attending', party_size: 4 }),
      g({ rsvp_status: 'declined', party_size: 3 }),
      g({ rsvp_status: 'pending', party_size: 2 }),
    ]);
    expect([stats.attending, stats.declined, stats.pending]).toEqual([1, 1, 1]);
    expect(stats.invited).toBe(9);
  });

  it('counts attending heads from who actually said yes', () => {
    // invited is the allowance; totalHeads is the confirmed reality.
    const stats = computeGuestStats([
      g({ rsvp_status: 'attending', party_size: 4, guest_members: [m(true), m(false), m(null)] }),
    ]);
    expect(stats.invited).toBe(4);
    expect(stats.totalHeads).toBe(2);   // primary + the one who said yes
  });

  it('handles an empty guest list', () => {
    const stats = computeGuestStats([]);
    expect([stats.total, stats.invited, stats.totalHeads]).toEqual([0, 0, 0]);
  });
});
