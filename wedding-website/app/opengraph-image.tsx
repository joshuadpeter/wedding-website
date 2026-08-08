import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getWeddingMeta } from '@/lib/wedding-meta';
import { nameFontSize } from '@/lib/og-card';

/**
 * The share card — what a guest sees when they paste the site into WhatsApp,
 * iMessage or a group chat.
 *
 * Deliberately mirrors the homepage hero (label → names → ampersand → divider
 * → date, same palette and faces) so the preview and the page read as one
 * thing. Everything comes from settings, so another couple gets their own card
 * with no code change.
 *
 * Note this is the one part of the site social crawlers are meant to fetch:
 * the app sends `noindex` everywhere, and `robots.txt` stays permissive
 * precisely so these scrapers can still read the tags and render this image.
 */
export const alt = 'Wedding invitation';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Rebuilt hourly rather than per request: scrapers hit this repeatedly and
// cache it hard, so a fresh render each time is wasted work against Supabase.
export const revalidate = 3600;

/* ── Palette, converted from the oklch tokens in globals.css ───────────── */
const INK = '#3179a6';        // --color-dusty-blue-60, the hero names
const SOFT = '#7a8189';       // --color-muted, the date and ampersand
const GOLD = '#dbb970';       // --color-gold-soft, the divider dot
const SILVER = '#c0c4cb';     // --color-silver-40, the divider lines
const PAPER = '#fdfcf8';      // --color-warm-white
const BLOOM_BLUE = '#d3e8f7'; // --color-dusty-blue-20
const BLOOM_SILVER = '#f7f8fa'; // --color-silver-10

export default async function Image() {
  const { partner1, partner2, weddingDate, heroLabel } = await getWeddingMeta();

  const [playfair, cormorant] = await Promise.all([
    readFile(join(process.cwd(), 'public/fonts/PlayfairDisplay-Regular.ttf')),
    readFile(join(process.cwd(), 'public/fonts/CormorantGaramond-Regular.ttf')),
  ]);

  const nameSize = nameFontSize(partner1, partner2);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: PAPER,
          fontFamily: 'Cormorant',
          position: 'relative',
        }}
      >
        {/* The hero's soft blooms. One layer per gradient — Satori renders a
            single background-image, not a stack of them, and a plain circle
            div gives a hard edge instead of the falloff the hero has. */}
        <div
          style={{
            position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
            backgroundImage: `radial-gradient(circle at 18% 42%, ${BLOOM_BLUE} 0%, ${BLOOM_BLUE}00 58%)`,
          }}
        />
        <div
          style={{
            position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
            backgroundImage: `radial-gradient(circle at 84% 78%, ${BLOOM_SILVER} 0%, ${BLOOM_SILVER}00 55%)`,
          }}
        />

        {/* Hairline frame */}
        <div
          style={{
            position: 'absolute', top: 28, left: 28, right: 28, bottom: 28,
            border: `1px solid ${SILVER}`,
          }}
        />

        <div
          style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            position: 'relative',
          }}
        >
          {heroLabel ? (
            <div
              style={{
                fontSize: 24, color: SOFT, letterSpacing: '0.24em',
                textTransform: 'uppercase', marginBottom: 30,
              }}
            >
              {heroLabel}
            </div>
          ) : null}

          <div style={{ fontFamily: 'Playfair', fontSize: nameSize, color: INK, lineHeight: 1.1 }}>
            {partner1}
          </div>
          <div style={{ fontSize: nameSize * 0.62, color: SOFT, lineHeight: 1.4 }}>&</div>
          <div style={{ fontFamily: 'Playfair', fontSize: nameSize, color: INK, lineHeight: 1.1 }}>
            {partner2}
          </div>

          {weddingDate ? (
            // A real element, not a fragment: Satori lays fragment children out
            // as siblings of the flex row rather than flowing them in the
            // parent column, which puts the divider beside the date.
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', width: 380, marginTop: 44 }}>
                <div style={{ flex: 1, height: 1, backgroundColor: SILVER }} />
                <div
                  style={{
                    width: 7, height: 7, borderRadius: '50%',
                    backgroundColor: GOLD, margin: '0 14px',
                  }}
                />
                <div style={{ flex: 1, height: 1, backgroundColor: SILVER }} />
              </div>

              <div style={{ fontSize: 36, color: SOFT, letterSpacing: '0.12em', marginTop: 34 }}>
                {weddingDate}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Playfair', data: playfair, style: 'normal', weight: 400 },
        { name: 'Cormorant', data: cormorant, style: 'normal', weight: 400 },
      ],
    },
  );
}
