import { describe, it, expect } from 'vitest';
import {
  computeSheetLayout, groupGuestsForZip, sanitiseGroupName, uniqueFileName,
  SHEET_GAP_RATIO,
} from '@/lib/invite-export';

/** The two real invite sizes, from getInviteDimensions(). */
const DIGITAL = { width: 1080, height: 1920 };
const PRINTED = { width: 1500, height: 2100 };

describe('computeSheetLayout', () => {
  it('places two digital pages side by side with a gap between them', () => {
    const gap = Math.round(1080 * SHEET_GAP_RATIO);
    const layout = computeSheetLayout([DIGITAL, DIGITAL]);

    expect(layout.width).toBe(1080 * 2 + gap);
    expect(layout.height).toBe(1920);
    expect(layout.positions[0].x).toBe(0);
    expect(layout.positions[1].x).toBe(1080 + gap);
  });

  it('scales the gap with the page, so print and digital look alike', () => {
    // A fixed pixel gap would look twice as tight on the larger printed page.
    const digital = computeSheetLayout([DIGITAL, DIGITAL]);
    const printed = computeSheetLayout([PRINTED, PRINTED]);

    const digitalGap = digital.positions[1].x - DIGITAL.width;
    const printedGap = printed.positions[1].x - PRINTED.width;
    expect(digitalGap / DIGITAL.width).toBeCloseTo(printedGap / PRINTED.width, 3);
  });

  it('adds no trailing gap after the last page', () => {
    const layout = computeSheetLayout([DIGITAL]);
    expect(layout.width).toBe(1080);
  });

  it('centres a shorter page rather than stretching it', () => {
    const layout = computeSheetLayout([
      { width: 1080, height: 1920 },
      { width: 1080, height: 1720 },
    ]);
    expect(layout.height).toBe(1920);
    expect(layout.positions[0].y).toBe(0);
    expect(layout.positions[1].y).toBe(100);
  });

  it('handles an empty list without producing a zero-size canvas request', () => {
    expect(computeSheetLayout([])).toEqual({ width: 0, height: 0, positions: [] });
  });
});

describe('sanitiseGroupName', () => {
  it('strips punctuation and joins words with underscores', () => {
    expect(sanitiseGroupName("Groom's Party")).toBe('Grooms_Party');
    // The stripped slash leaves a double space, which collapses to one underscore.
    expect(sanitiseGroupName('Work / Colleagues')).toBe('Work_Colleagues');
    expect(sanitiseGroupName('  Family  ')).toBe('Family');
  });

  it('falls back rather than producing an empty filename', () => {
    expect(sanitiseGroupName('***')).toBe('Untitled');
  });
});

describe('groupGuestsForZip', () => {
  const g = (tag: string | null, id = tag) => ({ tag, id });

  it('makes one group per tag, sorted, with untagged last', () => {
    const groups = groupGuestsForZip([
      g('Work'), g(null, 'none'), g('Family'), g('Work', 'work2'),
    ]);
    expect(groups.map(x => x.label)).toEqual(['Family', 'Work', 'Untagged']);
    expect(groups[1].guests).toHaveLength(2);
  });

  it('treats a blank tag as untagged', () => {
    const groups = groupGuestsForZip([g('   ', 'blank'), g(null, 'null')]);
    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe('Untagged');
    expect(groups[0].guests).toHaveLength(2);
  });

  it('splits an oversized tag into numbered parts', () => {
    // The risk the per-tag split exists to remove: one tag holding most of the
    // list puts us back to a single archive too large to build.
    const many = Array.from({ length: 120 }, (_, i) => g('Family', `f${i}`));
    const groups = groupGuestsForZip(many, 50);

    expect(groups.map(x => x.label)).toEqual(['Family_part1', 'Family_part2', 'Family_part3']);
    expect(groups.map(x => x.guests.length)).toEqual([50, 50, 20]);
  });

  it('does not add a part suffix to a group that fits', () => {
    const groups = groupGuestsForZip(Array.from({ length: 50 }, (_, i) => g('Family', `f${i}`)), 50);
    expect(groups.map(x => x.label)).toEqual(['Family']);
  });

  it('loses nobody when splitting', () => {
    const many = Array.from({ length: 137 }, (_, i) => g(i % 2 ? 'A' : 'B', `x${i}`));
    const groups = groupGuestsForZip(many, 20);
    const ids = groups.flatMap(x => x.guests.map(y => y.id));
    expect(new Set(ids).size).toBe(137);
  });

  it('returns nothing for an empty guest list', () => {
    expect(groupGuestsForZip([])).toEqual([]);
  });
});

describe('uniqueFileName', () => {
  it('suffixes duplicates so one guest cannot overwrite another', () => {
    const used = new Set<string>();
    expect(uniqueFileName('Smith_Jane', used)).toBe('Smith_Jane');
    expect(uniqueFileName('Smith_Jane', used)).toBe('Smith_Jane_2');
    expect(uniqueFileName('Smith_Jane', used)).toBe('Smith_Jane_3');
  });

  it('leaves distinct names alone', () => {
    const used = new Set<string>();
    expect(uniqueFileName('Smith_Jane', used)).toBe('Smith_Jane');
    expect(uniqueFileName('Smith_John', used)).toBe('Smith_John');
  });
});
