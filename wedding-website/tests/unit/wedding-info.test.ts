import { describe, it, expect } from 'vitest';
import { parseJsonSection } from '@/lib/wedding-info';

const defaults = { greeting: 'hi', submitLabel: 'Go', backgroundUrl: '' };

describe('parseJsonSection', () => {
  it('returns defaults when content is missing', () => {
    expect(parseJsonSection(undefined, defaults)).toEqual(defaults);
    expect(parseJsonSection(null, defaults)).toEqual(defaults);
    expect(parseJsonSection('', defaults)).toEqual(defaults);
  });

  it('merges stored JSON over defaults', () => {
    expect(parseJsonSection('{"greeting":"hello"}', defaults)).toEqual({
      greeting: 'hello', submitLabel: 'Go', backgroundUrl: '',
    });
  });

  it('falls back to defaults on invalid JSON', () => {
    expect(parseJsonSection('{not valid', defaults)).toEqual(defaults);
    expect(parseJsonSection('4:00 PM', defaults)).toEqual(defaults); // legacy plain-string content
  });

  it('does not mutate the defaults object', () => {
    const d = { ...defaults };
    parseJsonSection('{"greeting":"x"}', d);
    expect(d.greeting).toBe('hi');
  });
});
