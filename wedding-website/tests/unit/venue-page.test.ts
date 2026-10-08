import { describe, it, expect, beforeAll } from 'vitest';
import { ownStorageUrl, parseVenuePage, EMPTY_VENUE_PAGE } from '@/lib/venue-page';

const BASE = 'https://abc123.supabase.co';
const PIC = `${BASE}/storage/v1/object/public/wedding-photos/story-photo-1.png`;

beforeAll(() => { process.env.NEXT_PUBLIC_SUPABASE_URL = BASE; });

describe('ownStorageUrl', () => {
  it('accepts a public object in our own storage', () => {
    expect(ownStorageUrl(PIC)).toBe(PIC);
  });

  it('rejects other hosts, other paths, and non-URLs', () => {
    expect(ownStorageUrl('https://evil.example.com/storage/v1/object/public/x.png')).toBe('');
    expect(ownStorageUrl(`${BASE}/rest/v1/guests`)).toBe('');
    expect(ownStorageUrl('javascript:alert(1)')).toBe('');
    expect(ownStorageUrl('')).toBe('');
  });

  it('is not fooled by our base appearing as a prefix of another host', () => {
    expect(ownStorageUrl('https://abc123.supabase.co.evil.com/storage/v1/object/public/x.png')).toBe('');
  });
});

describe('parseVenuePage', () => {
  it('reads valid settings', () => {
    const s = parseVenuePage(JSON.stringify({
      layoutUrl: PIC, photosUrl: 'https://photos.example.com/album', photosMessage: 'Add yours!',
    }));
    expect(s).toEqual({ layoutUrl: PIC, photosUrl: 'https://photos.example.com/album', photosMessage: 'Add yours!' });
  });

  it('drops a layout picture from elsewhere and a non-https photo link', () => {
    const s = parseVenuePage(JSON.stringify({
      layoutUrl: 'https://elsewhere.example.com/plan.png', photosUrl: 'javascript:alert(1)',
    }));
    expect(s.layoutUrl).toBe('');
    expect(s.photosUrl).toBe('');
  });

  it('caps the message length', () => {
    expect(parseVenuePage(JSON.stringify({ photosMessage: 'x'.repeat(500) })).photosMessage).toHaveLength(300);
  });

  it('falls back to empty settings for missing or malformed JSON', () => {
    expect(parseVenuePage(null)).toEqual(EMPTY_VENUE_PAGE);
    expect(parseVenuePage('{not json')).toEqual(EMPTY_VENUE_PAGE);
    expect(parseVenuePage(JSON.stringify({ layoutUrl: 42 }))).toEqual(EMPTY_VENUE_PAGE);
  });
});
