import { describe, it, expect } from 'vitest';
import { buildGuestNameString } from '@/lib/guest-name';

const g = (first_name: string, last_name: string, party_size: number) =>
  ({ first_name, last_name, party_size });
const m = (first_name: string) => ({ first_name });

describe('buildGuestNameString', () => {
  it('solo guest → full name', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 1), [])).toBe('Alex Smith');
  });

  it('two named → "A & B"', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 2), [m('Jordan')])).toBe('Alex & Jordan');
  });

  it('three named → two names + "+1"', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 3), [m('Jordan'), m('Sam')]))
      .toBe('Alex & Jordan +1');
  });

  it('four named → two names + "+2"', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 4), [m('Jordan'), m('Sam'), m('Riley')]))
      .toBe('Alex & Jordan +2');
  });

  it('large party → two names + "+N"', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 5), [m('Jordan'), m('Sam'), m('Riley'), m('Pat')]))
      .toBe('Alex & Jordan +3');
  });

  it('only the primary named → "Alex +N"', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 4), [])).toBe('Alex +3');
  });

  it('primary + one unnamed → "Alex +1"', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 2), [])).toBe('Alex +1');
  });

  it('named member + remaining unnamed → two names + "+N"', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 3), [m('Jordan')])).toBe('Alex & Jordan +1');
  });

  it('ignores blank member names', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 2), [m('   ')])).toBe('Alex +1');
  });

  it('named members beyond party_size still resolve (no negative overflow)', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 1), [m('Jordan')])).toBe('Alex & Jordan');
  });
});
