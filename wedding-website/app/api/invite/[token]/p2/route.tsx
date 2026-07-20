import { ImageResponse } from 'next/og';
import {
  loadFonts, getFontConfig, getImageAsDataUrl,
  fetchWeddingConfig, fetchGuestByToken, generateQrDataUrl,
  getInviteDimensions, formatDeadline,
} from '../../utils';

export const runtime = 'nodejs';

/**
 * GET /api/invite/[token]/p2
 * 
 * Generates Page 2 (back) of the invite as a PNG image.
 * - Same background as Page 1 (or Page 2 background if configured)
 * - QR code linking to /rsvp/[token]
 * - Guest name and party member list
 * - RSVP deadline
 * 
 * Returns 404 for solo guests (party_size === 1 and no members).
 * For solo guests, the QR code will be on Page 1 in a future update,
 * but for now we generate Page 2 for all guests so they get the QR.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    const [fonts, guest, config] = await Promise.all([
      loadFonts(),
      fetchGuestByToken(token),
      fetchWeddingConfig(),
    ]);

    if (!guest) {
      return new Response('Guest not found', { status: 404 });
    }

    const { width, height } = getInviteDimensions(guest.printed_invite ?? false);
    const deadline = formatDeadline(guest.token_expires_at);

    // ── Build RSVP URL and QR code ──
    const origin = new URL(request.url).origin;
    const rsvpUrl = `${origin}/rsvp/${token}`;
    const qrSize = Math.round(width * 0.3); // 30% of width
    const qrDataUrl = await generateQrDataUrl(rsvpUrl, qrSize);

    // ── Background ──
    const bgImageUrl = config.template.page2ImageUrl || config.template.page1ImageUrl;
    let bgDataUrl = '';
    if (bgImageUrl) {
      bgDataUrl = await getImageAsDataUrl(bgImageUrl);
    }

    // ── Build member list ──
    const members = guest.guest_members || [];
    const namedMembers = members.filter(m => m.first_name?.trim());
    const totalSlots = Math.max(0, guest.party_size - 1);
    
    // Build display list: named members first, then "Guest N" placeholders
    const memberLines: string[] = [];
    for (const m of namedMembers) {
      const name = [m.first_name, m.last_name].filter(Boolean).join(' ').trim();
      memberLines.push(name);
    }
    for (let i = namedMembers.length; i < totalSlots; i++) {
      memberLines.push(`Guest ${i + 1}`);
    }

    // Font sizes
    const dark = '#1a2844';
    const soft = '#2c3e5a';
    const headingSize = Math.round(width * 0.03);
    const nameSize = Math.round(width * 0.022);
    const primaryNameSize = Math.round(width * 0.035);
    const rsvpSize = Math.round(width * 0.015);
    const scanSize = Math.round(width * 0.016);

    const hasMembers = memberLines.length > 0;

    // Gifting info
    const { gifting } = config;
    const showGifting = gifting.visible && (gifting.message || gifting.paymentLink);
    const giftingHeadingSize = Math.round(width * 0.022);
    const giftingBodySize = Math.round(width * 0.015);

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

            {/* Primary guest name */}
            <div style={{ display: 'flex', fontSize: primaryNameSize, fontFamily: 'CormorantBold', letterSpacing: '0.15em', textTransform: 'uppercase' }}>
              {guest.first_name} {guest.last_name}
            </div>

            {/* Party members section */}
            {hasMembers && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: Math.round(height * 0.025) }}>
                <div style={{ display: 'flex', fontSize: headingSize, fontFamily: 'Cormorant', letterSpacing: '0.2em', textTransform: 'uppercase', color: soft }}>
                  and party
                </div>

                {/* Member names */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: Math.round(height * 0.015) }}>
                  {memberLines.map((name, i) => (
                    <div key={i} style={{ display: 'flex', fontSize: nameSize, fontFamily: 'Cormorant', letterSpacing: '0.12em', color: dark, marginTop: i > 0 ? 6 : 0 }}>
                      {name}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* QR Code */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: Math.round(height * 0.03) }}>
              <div style={{ display: 'flex', borderRadius: 12, overflow: 'hidden' }}>
                <img src={qrDataUrl} width={qrSize} height={qrSize} style={{ width: qrSize, height: qrSize }} />
              </div>
              <div style={{ display: 'flex', fontSize: scanSize, fontFamily: 'Cormorant', letterSpacing: '0.2em', textTransform: 'uppercase', color: soft, marginTop: Math.round(height * 0.012) }}>
                scan to rsvp
              </div>
            </div>

            {/* RSVP deadline */}
            <div style={{ display: 'flex', fontSize: rsvpSize, fontFamily: 'Cormorant', letterSpacing: '0.2em', textTransform: 'uppercase', color: soft, marginTop: Math.round(height * 0.02), opacity: deadline ? 1 : 0 }}>
              {deadline ? `RSVP by ${deadline}` : '.'}
            </div>

            {/* ── Gifting & Registry ── */}
            {showGifting && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: Math.round(height * 0.025) }}>
                {/* Decorative divider */}
                <div style={{ display: 'flex', width: Math.round(width * 0.15), height: 1, backgroundColor: soft, opacity: 0.4 }} />

                {/* Heading */}
                <div style={{ display: 'flex', fontSize: giftingHeadingSize, fontFamily: 'CormorantBold', letterSpacing: '0.18em', textTransform: 'uppercase', color: dark, marginTop: Math.round(height * 0.015) }}>
                  {gifting.heading}
                </div>

                {/* Message — render each line separately for clean formatting */}
                {gifting.message && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 10, maxWidth: Math.round(width * 0.75) }}>
                    {gifting.message.split(/\r?\n/).filter(Boolean).map((line, i) => (
                      <div key={i} style={{ display: 'flex', fontSize: giftingBodySize, fontFamily: 'Cormorant', color: soft, lineHeight: 1.5, marginTop: i > 0 ? 2 : 0 }}>
                        {line.trim()}
                      </div>
                    ))}
                  </div>
                )}

                {/* Payment / Bank details — render each line separately */}
                {gifting.paymentLink && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 8 }}>
                    {gifting.paymentLink.split('\n').filter(Boolean).map((line, i) => (
                      <div key={i} style={{ display: 'flex', fontSize: giftingBodySize, fontFamily: 'Cormorant', color: dark, letterSpacing: '0.05em', marginTop: i > 0 ? 4 : 0 }}>
                        {line.trim()}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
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
    console.error('Invite P2 generation error:', error);
    return new Response(`Error generating invite: ${error.message}`, { status: 500 });
  }
}
