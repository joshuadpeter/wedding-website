import { describe, it, expect } from 'vitest';
import { guestSeatingStatus, memberSeatingStatus } from '@/lib/seating-status';

describe('guestSeatingStatus', () => {
  it('maps attending → attending', () => {
    expect(guestSeatingStatus('attending')).toBe('attending');
  });

  it('maps declined → declined', () => {
    expect(guestSeatingStatus('declined')).toBe('declined');
  });

  it('maps pending → pending', () => {
    expect(guestSeatingStatus('pending')).toBe('pending');
  });

  it('treats unknown / null / undefined as pending (no response yet)', () => {
    expect(guestSeatingStatus('')).toBe('pending');
    expect(guestSeatingStatus('something-else')).toBe('pending');
    expect(guestSeatingStatus(null)).toBe('pending');
    expect(guestSeatingStatus(undefined)).toBe('pending');
  });
});

describe('memberSeatingStatus', () => {
  it('a member of a DECLINED party is declined regardless of their own flag', () => {
    expect(memberSeatingStatus('declined', true)).toBe('declined');
    expect(memberSeatingStatus('declined', false)).toBe('declined');
    expect(memberSeatingStatus('declined', null)).toBe('declined');
  });

  it('a member of a PENDING party is pending regardless of their own flag', () => {
    expect(memberSeatingStatus('pending', true)).toBe('pending');
    expect(memberSeatingStatus('pending', false)).toBe('pending');
    expect(memberSeatingStatus('pending', null)).toBe('pending');
  });

  it('when the party is attending, the member’s own is_attending decides', () => {
    expect(memberSeatingStatus('attending', true)).toBe('attending');
    expect(memberSeatingStatus('attending', false)).toBe('declined');
    expect(memberSeatingStatus('attending', null)).toBe('pending');
    expect(memberSeatingStatus('attending', undefined)).toBe('pending');
  });
});
