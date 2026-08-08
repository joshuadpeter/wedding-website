import { describe, it, expect } from 'vitest';
import { buildGuestNameString } from '@/lib/guest-name';

const g = (first_name: string, last_name: string, party_size: number) =>
  ({ first_name, last_name, party_size });
/** A member with no surname recorded — common when only a first name was typed. */
const m = (first_name: string) => ({ first_name, last_name: null });
/** A member with a surname. */
const ml = (first_name: string, last_name: string) => ({ first_name, last_name });

describe('buildGuestNameString', () => {
  it('solo guest → full name, no suffix', () => {
    expect(buildGuestNameString(g('Alex', 'Smith', 1), [])).toBe('Alex Smith');
  });

  describe('married couple (surnames match)', () => {
    it('prints both first names with the surname once', () => {
      expect(buildGuestNameString(g('John', 'Smith', 2), [ml('Jane', 'Smith')]))
        .toBe('John & Jane Smith');
    });

    it('matches regardless of case or surrounding whitespace', () => {
      expect(buildGuestNameString(g('John', 'Smith', 2), [ml('Jane', ' smith ')]))
        .toBe('John & Jane Smith');
    });

    it('counts the rest of the party after the couple', () => {
      expect(buildGuestNameString(g('John', 'Smith', 4), [ml('Jane', 'Smith'), m('Sam')]))
        .toBe('John & Jane Smith +2');
    });

    it('only considers the first named member — a later match does not pair', () => {
      expect(buildGuestNameString(g('John', 'Smith', 3), [ml('Jane', 'Doe'), ml('Sam', 'Smith')]))
        .toBe('John Smith +2');
    });
  });

  describe('everyone else → the primary\'s full name + "+N"', () => {
    it('unnamed plus-one', () => {
      expect(buildGuestNameString(g('Alex', 'Smith', 2), [])).toBe('Alex Smith +1');
    });

    it('larger party, nobody else named', () => {
      expect(buildGuestNameString(g('Alex', 'Smith', 4), [])).toBe('Alex Smith +3');
    });

    it('a named member whose surname differs', () => {
      expect(buildGuestNameString(g('John', 'Smith', 2), [ml('Jane', 'Doe')]))
        .toBe('John Smith +1');
    });

    it('a named member with no surname recorded', () => {
      // A blank surname is unknown, not shared — pairing them would assert a
      // marriage the guest list never recorded.
      expect(buildGuestNameString(g('John', 'Smith', 2), [m('Jane')])).toBe('John Smith +1');
    });

    it('a matching surname the primary does not have', () => {
      expect(buildGuestNameString(g('John', '', 2), [ml('Jane', 'Smith')])).toBe('John +1');
    });

    it('several named members, none sharing the surname', () => {
      expect(buildGuestNameString(g('Alex', 'Smith', 5), [m('Jordan'), m('Sam'), m('Riley')]))
        .toBe('Alex Smith +4');
    });
  });

  describe('inconsistent data', () => {
    it('ignores blank member names', () => {
      expect(buildGuestNameString(g('Alex', 'Smith', 2), [m('   ')])).toBe('Alex Smith +1');
    });

    it('named members beyond party_size still resolve (no negative overflow)', () => {
      expect(buildGuestNameString(g('Alex', 'Smith', 1), [m('Jordan')])).toBe('Alex Smith +1');
    });

    it('a couple recorded with party_size 1 still pairs', () => {
      expect(buildGuestNameString(g('John', 'Smith', 1), [ml('Jane', 'Smith')]))
        .toBe('John & Jane Smith');
    });

    it('survives a primary with no surname', () => {
      expect(buildGuestNameString(g('Alex', '', 3), [])).toBe('Alex +2');
    });
  });
});
