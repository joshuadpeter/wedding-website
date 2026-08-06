import { describe, it, expect } from 'vitest';
import { googleFontsUrl, ADMIN_PICKER_FONTS } from '@/lib/google-fonts';

describe('googleFontsUrl', () => {
  it('builds a URL for a known family', () => {
    const url = googleFontsUrl(['Playfair Display'])!;
    expect(url).toContain('https://fonts.googleapis.com/css2?');
    expect(url).toContain('family=Playfair+Display:wght@400;500;600;700');
    expect(url).toContain('&display=swap');
  });

  it('combines multiple families into one request', () => {
    const url = googleFontsUrl(['Playfair Display', 'Lora'])!;
    expect(url.match(/family=/g)).toHaveLength(2);
  });

  it('skips system stacks that need no download', () => {
    expect(googleFontsUrl(['Georgia', 'system-ui'])).toBeNull();
    const url = googleFontsUrl(['Georgia', 'Lora'])!;
    expect(url.match(/family=/g)).toHaveLength(1);
    expect(url).toContain('Lora');
  });

  it('ignores unknown names and empty input', () => {
    expect(googleFontsUrl(['Not A Font'])).toBeNull();
    expect(googleFontsUrl([])).toBeNull();
    expect(googleFontsUrl([null, undefined, ''])).toBeNull();
  });

  it('collapses duplicates and is order-stable (cache friendly)', () => {
    const a = googleFontsUrl(['Lora', 'Lora', 'Playfair Display'])!;
    const b = googleFontsUrl(['Playfair Display', 'Lora'])!;
    expect(a.match(/family=/g)).toHaveLength(2);
    expect(a).toBe(b);
  });

  it('covers every admin-pickable font', () => {
    const url = googleFontsUrl(ADMIN_PICKER_FONTS)!;
    expect(url.match(/family=/g)).toHaveLength(ADMIN_PICKER_FONTS.length);
  });

  it('includes the fonts the vendor form and invite editor offer', () => {
    // Regression guard: these are selectable in the UI, so they must resolve.
    for (const f of ['Cormorant Garamond', 'Great Vibes', 'Playfair Display', 'Lora',
                     'Montserrat', 'Raleway', 'Lato', 'Merriweather', 'Dancing Script',
                     'Josefin Sans', 'Libre Baskerville', 'Inter']) {
      expect(googleFontsUrl([f]), `${f} should resolve to a stylesheet`).not.toBeNull();
    }
  });
});
