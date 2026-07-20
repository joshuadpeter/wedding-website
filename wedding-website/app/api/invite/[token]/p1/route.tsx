import { ImageResponse } from 'next/og';
import {
  loadFonts, getFontConfig, getImageAsDataUrl,
  fetchWeddingConfig, fetchGuestByToken, buildGuestNameString,
  getInviteDimensions, formatDeadline,
} from '../../utils';

export const runtime = 'nodejs';

/**
 * GET /api/invite/[token]/p1
 * 
 * Generates Page 1 (front) of the invite as a PNG image.
 * - Background from invite_template config
 * - Couple names, date, venue, time from wedding_info
 * - Guest name from the guest record
 * - "reception to follow" conditional on ceremony_invited
 * - RSVP deadline if token_expires_at is set
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    // ── Parallel fetch: fonts, guest, config ──
    const [fonts, guest, config] = await Promise.all([
      loadFonts(),
      fetchGuestByToken(token),
      fetchWeddingConfig(),
    ]);

    if (!guest) {
      return new Response('Guest not found', { status: 404 });
    }

    const { width, height } = getInviteDimensions(guest.printed_invite ?? false);
    const guestName = buildGuestNameString(guest, guest.guest_members);
    const deadline = formatDeadline(guest.token_expires_at);

    // ── Cache background as data URL (avoids Supabase refetch) ──
    let bgDataUrl = '';
    if (config.template.page1ImageUrl) {
      bgDataUrl = await getImageAsDataUrl(config.template.page1ImageUrl);
    }

    // Font sizes
    const nameSize = Math.round(width * 0.052);
    const ampSize = Math.round(width * 0.07);
    const smallCaps = Math.round(width * 0.016);
    const dateSize = Math.round(width * 0.035);
    const venueNameSize = Math.round(width * 0.026);
    const venueSubSize = Math.round(width * 0.017);
    const timeSize = Math.round(width * 0.045);
    const receptionSize = Math.round(width * 0.038);
    const rsvpSize = Math.round(width * 0.015);
    const dark = '#1a2844';
    const soft = '#2c3e5a';

    const displayTime = guest.ceremony_invited ? config.guestArrivalTime : config.cocktailTime;
    const receptionText = guest.ceremony_invited ? 'reception to follow' : '';

    return new ImageResponse(
      (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            height: '100%',
            fontFamily: 'Cormorant',
            color: dark,
            backgroundColor: '#e8eff6',
            position: 'relative',
          }}
        >
          {/* Background */}
          <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
            {bgDataUrl ? (
              <img src={bgDataUrl} width={width} height={height} style={{ width: '100%', height: '100%' }} />
            ) : (
              <div style={{ display: 'flex', width: '100%', height: '100%', background: 'linear-gradient(180deg, #d4e4f0 0%, #f5f8fc 50%, #d4e4f0 100%)' }} />
            )}
          </div>

          {/* Content */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 40px' }}>
            {/* Couple name 1 */}
            <div style={{ display: 'flex', fontSize: nameSize, fontFamily: 'Cormorant', letterSpacing: '0.18em', textTransform: 'uppercase' }}>
              {config.partner1}
            </div>

            {/* Ampersand */}
            <div style={{ display: 'flex', fontSize: ampSize, fontFamily: 'GreatVibes', color: dark, marginTop: Math.round(height * 0.005) }}>
              &amp;
            </div>

            {/* Couple name 2 */}
            <div style={{ display: 'flex', fontSize: nameSize, fontFamily: 'Cormorant', letterSpacing: '0.18em', textTransform: 'uppercase', marginTop: Math.round(height * 0.005) }}>
              {config.partner2}
            </div>

            {/* "Together with their families / invite {name} / to celebrate" */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: Math.round(height * 0.03) }}>
              <div style={{ display: 'flex', fontSize: smallCaps, fontFamily: 'Cormorant', letterSpacing: '0.25em', textTransform: 'uppercase', color: soft }}>
                together with their families
              </div>
              <div style={{ display: 'flex', fontSize: smallCaps, fontFamily: 'Cormorant', letterSpacing: '0.25em', textTransform: 'uppercase', color: soft, marginTop: 6 }}>
                invite {guestName}
              </div>
              <div style={{ display: 'flex', fontSize: smallCaps, fontFamily: 'Cormorant', letterSpacing: '0.25em', textTransform: 'uppercase', color: soft, marginTop: 6 }}>
                to celebrate their wedding
              </div>
            </div>

            {/* Date */}
            <div style={{ display: 'flex', fontSize: dateSize, fontFamily: 'Cormorant', letterSpacing: '0.1em', textTransform: 'uppercase', marginTop: Math.round(height * 0.035) }}>
              {config.weddingDate}
            </div>

            {/* Venue */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: Math.round(height * 0.022) }}>
              <div style={{ display: 'flex', fontSize: venueNameSize, fontFamily: 'CormorantBold', letterSpacing: '0.18em', textTransform: 'uppercase' }}>
                {config.venueName}
              </div>
              <div style={{ display: 'flex', fontSize: venueSubSize, fontFamily: 'Cormorant', color: soft, letterSpacing: '0.18em', textTransform: 'uppercase', marginTop: 8 }}>
                {config.venueAddress}
              </div>
            </div>

            {/* Time — ceremony time for ceremony guests, reception time for reception-only */}
            <div style={{ display: 'flex', fontSize: timeSize, fontFamily: 'Cormorant', letterSpacing: '0.08em', marginTop: Math.round(height * 0.028) }}>
              {displayTime}
            </div>

            {/* "reception to follow" */}
            <div style={{ display: 'flex', fontSize: receptionSize, fontFamily: 'GreatVibes', color: soft, marginTop: Math.round(height * 0.008), opacity: receptionText ? 1 : 0 }}>
              {receptionText || '.'}
            </div>

            {/* RSVP deadline */}
            <div style={{ display: 'flex', fontSize: rsvpSize, fontFamily: 'Cormorant', letterSpacing: '0.2em', textTransform: 'uppercase', color: soft, marginTop: Math.round(height * 0.03), opacity: deadline ? 1 : 0 }}>
              {deadline ? `RSVP by ${deadline}` : '.'}
            </div>
          </div>
        </div>
      ),
      {
        width,
        height,
        fonts: getFontConfig(fonts),
      }
    );
  } catch (error: any) {
    console.error('Invite P1 generation error:', error);
    return new Response(`Error generating invite: ${error.message}`, { status: 500 });
  }
}
