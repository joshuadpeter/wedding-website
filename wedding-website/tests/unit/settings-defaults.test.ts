import { describe, it, expect } from 'vitest';
import {
  RSVP_CONTENT_DEFAULTS,
  GIFTING_DEFAULTS,
  VENDOR_FORM_DEFAULTS,
} from '@/lib/settings-defaults';

// These defaults are the single source of truth consumed by the public pages,
// the admin form seed, and the save-action fallbacks. If a key disappears, a
// consumer that destructures it silently breaks — so pin the shapes here.

describe('RSVP_CONTENT_DEFAULTS', () => {
  const keys = [
    'greeting', 'acceptLabel', 'declineLabel', 'messagePlaceholder', 'thankYouTitle',
    'thankYouBody', 'submitLabel', 'declineTitle', 'declineBody', 'attendingQuestion',
    'ceremonyQuestion', 'ceremonyHint', 'ceremonyYesLabel', 'ceremonyNoLabel',
    'partyTitle', 'partyHint', 'soloMessage', 'backgroundUrl',
  ];
  it('has all 18 expected keys', () => {
    expect(Object.keys(RSVP_CONTENT_DEFAULTS).sort()).toEqual([...keys].sort());
  });
  it('interpolation placeholder {name} is present where expected', () => {
    expect(RSVP_CONTENT_DEFAULTS.greeting).toContain('{name}');
    expect(RSVP_CONTENT_DEFAULTS.thankYouTitle).toContain('{name}');
  });
});

describe('GIFTING_DEFAULTS', () => {
  it('is hidden by default and has content fields', () => {
    expect(GIFTING_DEFAULTS.visible).toBe(false);
    expect(GIFTING_DEFAULTS).toHaveProperty('heading');
    expect(GIFTING_DEFAULTS).toHaveProperty('paymentLink');
  });
});

describe('VENDOR_FORM_DEFAULTS', () => {
  it('carries the design, content, and visibility keys the vendor page maps', () => {
    for (const k of ['heading', 'subheading', 'submitLabel', 'accentColor', 'headingFont',
      'showStaffAttending', 'showEmail']) {
      expect(VENDOR_FORM_DEFAULTS).toHaveProperty(k);
    }
  });
});
