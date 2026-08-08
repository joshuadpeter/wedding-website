import { describe, it, expect } from 'vitest';
import { nameFontSize } from '@/lib/og-card';

describe('nameFontSize', () => {
  it('gives short names the largest size', () => {
    expect(nameFontSize('Alex', 'Sam')).toBe(84);
  });

  it('steps down as the longer name grows', () => {
    expect(nameFontSize('Joshua Peter', 'Sasha Ramdhan')).toBe(68);
    expect(nameFontSize('Alexandra Constance', 'Sam')).toBe(52);
  });

  it('sizes on the longer of the two, not the first', () => {
    // The bug worth guarding: reading only partner1 would keep the type large
    // and run partner2 off the edge of a fixed-width card.
    expect(nameFontSize('Al', 'Bartholomew Fitzwilliam')).toBe(52);
    expect(nameFontSize('Bartholomew Fitzwilliam', 'Al')).toBe(52);
  });

  it('bottoms out rather than shrinking forever', () => {
    expect(nameFontSize('A'.repeat(60), 'B')).toBe(42);
  });

  it('handles the unconfigured placeholder names', () => {
    // What a fresh deployment renders before any settings are saved.
    expect(nameFontSize('Partner One', 'Partner Two')).toBe(84);
  });
});
