import { ImageResponse } from 'next/og';
import { supabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';

/**
 * Test route: /api/invite/test
 * Proof-of-concept for invite image generation with custom fonts.
 */
export async function GET(request: Request) {
  try {
    // ── Determine base URL for font loading ──
    const reqUrl = new URL(request.url);
    const baseOrigin = reqUrl.origin;

    // ── Load fonts from public directory via HTTP (works in all environments) ──
    const [cormorantRes, cormorantBoldRes, greatVibesRes] = await Promise.all([
      fetch(`${baseOrigin}/fonts/CormorantGaramond-Regular.ttf`),
      fetch(`${baseOrigin}/fonts/CormorantGaramond-SemiBold.ttf`),
      fetch(`${baseOrigin}/fonts/GreatVibes-Regular.ttf`),
    ]);

    const cormorantData = await cormorantRes.arrayBuffer();
    const cormorantBoldData = await cormorantBoldRes.arrayBuffer();
    const greatVibesData = await greatVibesRes.arrayBuffer();

    // ── Fetch all wedding_info rows ──
    const { data: infoList } = await supabaseAdmin
      .from('wedding_info')
      .select('section, title, content');

    const info: Record<string, { title: string; content: string }> = {};
    for (const row of infoList || []) {
      info[row.section] = { title: row.title, content: row.content };
    }

    // ── Parse configs ──
    const partner1 = info.couple?.title || 'Joshua Peter';
    const partner2 = info.couple?.content || 'Sasha Ramdhan';
    const weddingDate = info.wedding_date?.title || 'Saturday, 10th October, 2026';

    let ceremonyTime = '2:00 PM';
    try {
      const parsed = JSON.parse(info.ceremony?.content || '{}');
      ceremonyTime = parsed.time || '2:00 PM';
    } catch { /* use default */ }

    const venueName = info.venue?.title || 'The Anchorage';
    const venueAddress = info.venue?.content || 'Chaguaramas, Trinidad';

    // Parse invite template config for background image
    let bgUrl = '';
    try {
      const tmpl = JSON.parse(info.invite_template?.content || '{}');
      bgUrl = tmpl.page1ImageUrl || '';
    } catch { /* use defaults */ }

    // ── URL params ──
    const url = new URL(request.url);
    const printed = url.searchParams.get('printed') === 'true';
    const width = printed ? 1500 : 1080;
    const height = printed ? 2100 : 1920;
    const testGuestName = url.searchParams.get('name') || 'John & Jane Smith';
    const testDeadline = 'September 1st 2026';
    const ceremonyInvited = url.searchParams.get('ceremony') !== 'false';

    // Font sizes relative to width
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

    const receptionText = ceremonyInvited ? 'reception to follow' : '';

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
          {/* Background image */}
          <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
            {bgUrl ? (
              <img
                src={bgUrl}
                width={width}
                height={height}
                style={{ width: '100%', height: '100%' }}
              />
            ) : (
              <div style={{ display: 'flex', width: '100%', height: '100%', background: 'linear-gradient(180deg, #d4e4f0 0%, #e8eff6 30%, #f5f8fc 50%, #e8eff6 70%, #d4e4f0 100%)' }} />
            )}
          </div>

          {/* Content */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 40px' }}>
            <div style={{ display: 'flex', fontSize: nameSize, fontFamily: 'Cormorant', letterSpacing: '0.18em', textTransform: 'uppercase' }}>{partner1}</div>
            <div style={{ display: 'flex', fontSize: ampSize, fontFamily: 'GreatVibes', color: dark, marginTop: Math.round(height * 0.005) }}>&amp;</div>
            <div style={{ display: 'flex', fontSize: nameSize, fontFamily: 'Cormorant', letterSpacing: '0.18em', textTransform: 'uppercase', marginTop: Math.round(height * 0.005) }}>{partner2}</div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: Math.round(height * 0.03) }}>
              <div style={{ display: 'flex', fontSize: smallCaps, fontFamily: 'Cormorant', letterSpacing: '0.25em', textTransform: 'uppercase', color: soft }}>together with their families</div>
              <div style={{ display: 'flex', fontSize: smallCaps, fontFamily: 'Cormorant', letterSpacing: '0.25em', textTransform: 'uppercase', color: soft, marginTop: 6 }}>invite {testGuestName}</div>
              <div style={{ display: 'flex', fontSize: smallCaps, fontFamily: 'Cormorant', letterSpacing: '0.25em', textTransform: 'uppercase', color: soft, marginTop: 6 }}>to celebrate their wedding</div>
            </div>

            <div style={{ display: 'flex', fontSize: dateSize, fontFamily: 'Cormorant', letterSpacing: '0.1em', textTransform: 'uppercase', marginTop: Math.round(height * 0.035) }}>{weddingDate}</div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: Math.round(height * 0.022) }}>
              <div style={{ display: 'flex', fontSize: venueNameSize, fontFamily: 'CormorantBold', letterSpacing: '0.18em', textTransform: 'uppercase' }}>{venueName}</div>
              <div style={{ display: 'flex', fontSize: venueSubSize, fontFamily: 'Cormorant', color: soft, letterSpacing: '0.18em', textTransform: 'uppercase', marginTop: 8 }}>{venueAddress}</div>
            </div>

            <div style={{ display: 'flex', fontSize: timeSize, fontFamily: 'Cormorant', letterSpacing: '0.08em', marginTop: Math.round(height * 0.028) }}>{ceremonyTime}</div>

            <div style={{ display: 'flex', fontSize: receptionSize, fontFamily: 'GreatVibes', color: soft, marginTop: Math.round(height * 0.008), opacity: receptionText ? 1 : 0 }}>{receptionText || '.'}</div>

            <div style={{ display: 'flex', fontSize: rsvpSize, fontFamily: 'Cormorant', letterSpacing: '0.2em', textTransform: 'uppercase', color: soft, marginTop: Math.round(height * 0.03) }}>RSVP by {testDeadline}</div>
          </div>
        </div>
      ),
      {
        width,
        height,
        fonts: [
          { name: 'Cormorant', data: cormorantData, weight: 400 as const, style: 'normal' as const },
          { name: 'CormorantBold', data: cormorantBoldData, weight: 600 as const, style: 'normal' as const },
          { name: 'GreatVibes', data: greatVibesData, weight: 400 as const, style: 'normal' as const },
        ],
      }
    );
  } catch (error: any) {
    console.error('Invite generation error:', error);
    return new Response(`Error generating invite: ${error.message}`, { status: 500 });
  }
}
