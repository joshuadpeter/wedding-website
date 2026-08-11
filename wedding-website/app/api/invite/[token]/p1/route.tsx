import { ImageResponse } from 'next/og';
import {
  loadFonts, getFontConfig, getImageAsDataUrl,
  fetchWeddingConfig, fetchGuestByToken, buildGuestNameString,
  getInviteDimensions, formatDeadline,
  buildLayerContext, renderLayersJsx, getEffectiveLayers,
} from '../../utils';

export const runtime = 'nodejs';

/**
 * GET /api/invite/[token]/p1
 * 
 * Generates Page 1 (front) of the invite as a PNG image.
 * Uses the dynamic TextLayer[] system to render all elements.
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

    // ── Determine display time based on ceremony vs cocktail guest ──
    // The printed invite carries the ceremony time, not the earlier arrival
    // time — the arrival time is guidance for the website and schedule, and on
    // a card it reads as though the ceremony itself starts then.
    const displayTime = guest.ceremony_invited ? config.ceremonyTime : config.cocktailTime;

    // ── Build member list for the layer context ──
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

    // ── Build context + get layers ──
    const layerCtx = buildLayerContext(config, {
      guestName,
      memberNames,
      deadline,
      displayTime,
      ceremonyInvited: guest.ceremony_invited ?? true,
    });

    const layers = getEffectiveLayers('p1', config.template);
    const renderCtx = { layerCtx, width, height };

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
    console.error('Invite P1 generation error:', error);
    return new Response(`Error generating invite: ${error.message}`, { status: 500 });
  }
}
