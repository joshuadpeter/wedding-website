import { ImageResponse } from 'next/og';
import { requireAuth } from '@/lib/auth';
import {
  loadFonts, getFontConfig, getImageAsDataUrl,
  fetchWeddingConfig, generateQrDataUrl,
  buildLayerContext, renderLayersJsx, getEffectiveLayers,
} from '../utils';

export const runtime = 'nodejs';

/**
 * Test route: /api/invite/test
 *
 * Generates a test invite image using the dynamic layer system.
 * Supports both P1 (front) and P2 (back) preview via ?page=p1|p2.
 * Uses the saved layer arrays from the template config.
 *
 * Admin-only: this is a preview/debug tool used by the invite editor —
 * it discloses the live template design and burns CPU on every hit.
 */
export async function GET(request: Request) {
  try {
    await requireAuth();
  } catch {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const printed = url.searchParams.get('printed') === 'true';
    const page = (url.searchParams.get('page') || 'p1') as 'p1' | 'p2';
    const testGuestName = url.searchParams.get('name') || 'John & Jane Smith';

    const width = printed ? 1500 : 1080;
    const height = printed ? 2100 : 1920;

    const [fonts, config] = await Promise.all([
      loadFonts(),
      fetchWeddingConfig(),
    ]);

    // ── Build context with sample data ──
    const layerCtx = buildLayerContext(config, {
      guestName: testGuestName,
      memberNames: ['Jane Smith', 'Guest 1'],
      deadline: 'September 1st 2026',
      // Matches the real invite: ceremony time, not the earlier arrival time.
      displayTime: config.ceremonyTime,
    });

    // ── Background ──
    const bgImageUrl = page === 'p2'
      ? (config.template.page2ImageUrl || config.template.page1ImageUrl)
      : config.template.page1ImageUrl;
    let bgDataUrl = '';
    if (bgImageUrl) {
      try {
        bgDataUrl = await getImageAsDataUrl(bgImageUrl);
      } catch { /* fallback to gradient */ }
    }

    // ── QR code for P2 ──
    let qrDataUrl: string | undefined;
    if (page === 'p2') {
      const layers = getEffectiveLayers('p2', config.template);
      const qrLayer = layers.find(l => l.type === 'qr_code');
      const qrSizeMultiplier = qrLayer?.fontSize ?? config.template.qrSizeMultiplier;
      const qrSize = Math.round(width * qrSizeMultiplier);
      const origin = url.origin;
      qrDataUrl = await generateQrDataUrl(`${origin}/rsvp/test`, qrSize);
    }

    const layers = getEffectiveLayers(page, config.template);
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
          {/* Background image */}
          <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
            {bgDataUrl ? (
              <img src={bgDataUrl} width={width} height={height} style={{ width: '100%', height: '100%' }} />
            ) : (
              <div style={{ display: 'flex', width: '100%', height: '100%', background: 'linear-gradient(180deg, #d4e4f0 0%, #e8eff6 30%, #f5f8fc 50%, #e8eff6 70%, #d4e4f0 100%)' }} />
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
    console.error('Invite test generation error:', error);
    return new Response(`Error generating invite: ${error.message}`, { status: 500 });
  }
}
