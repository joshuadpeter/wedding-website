import { ImageResponse } from 'next/og';
import {
  loadFonts, getFontConfig, getImageAsDataUrl,
  fetchWeddingConfig, fetchGuestByToken, generateQrDataUrl,
  getInviteDimensions, formatDeadline,
  buildLayerContext, renderLayersJsx, getEffectiveLayers,
} from '../../utils';

export const runtime = 'nodejs';

/**
 * GET /api/invite/[token]/p2
 * 
 * Generates Page 2 (back) of the invite as a PNG image.
 * Uses the dynamic TextLayer[] system to render all elements.
 * Special layer types (qr_code, party_members, gifting) are handled
 * by the renderLayerJsx helper.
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

    // Get QR size from the qr_code layer, or fall back to legacy config
    const layers = getEffectiveLayers('p2', config.template);
    const qrLayer = layers.find(l => l.type === 'qr_code');
    const qrSizeMultiplier = qrLayer?.fontSize ?? config.template.qrSizeMultiplier;
    const qrSize = Math.round(width * qrSizeMultiplier);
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
    const memberNames: string[] = [];
    for (const m of namedMembers) {
      memberNames.push([m.first_name, m.last_name].filter(Boolean).join(' ').trim());
    }
    for (let i = namedMembers.length; i < totalSlots; i++) {
      memberNames.push(`Guest ${i + 1}`);
    }

    // ── Build context ──
    const layerCtx = buildLayerContext(config, {
      guestName: `${guest.first_name} ${guest.last_name}`,
      memberNames,
      deadline,
      ceremonyInvited: guest.ceremony_invited ?? true,
    });

    const renderCtx = {
      layerCtx,
      width,
      height,
      qrDataUrl,
      gifting: config.gifting,
    };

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
            color: '#1a2844',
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

          {/* Content — absolutely positioned layers */}
          {renderLayersJsx(layers, renderCtx)}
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
