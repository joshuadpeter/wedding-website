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

  it('three named → "A, B & C"', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 3), [m('Jordan'), m('Sam')]))
      .toBe('Alex, Jordan & Sam');
  });

  it('four named → all shown', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 4), [m('Jordan'), m('Sam'), m('Riley')]))
      .toBe('Alex, Jordan, Sam & Riley');
  });

  it('five+ named → truncates to "& N others"', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 5), [m('Jordan'), m('Sam'), m('Riley'), m('Pat')]))
      .toBe('Alex, Jordan, Sam & 2 others');
  });

  it('primary + one unnamed → "& 1 Guest"', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 2), [])).toBe('Alex Smith & 1 Guest');
  });

  it('primary + multiple unnamed → "& N Guests"', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 3), [])).toBe('Alex Smith & 2 Guests');
  });

  it('named member + remaining unnamed → "& N Guest(s)"', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 3), [m('Jordan')])).toBe('Alex, Jordan & 1 Guest');
  });

  it('ignores blank member names', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 2), [m('   ')])).toBe('Alex Smith & 1 Guest');
  });
});
