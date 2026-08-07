import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import LandingClient from './LandingClient';
import { GUEST_TOKEN_COOKIE } from '@/lib/guest-session';
import type { Database } from '@/lib/database.types';

// force-dynamic ensures every request is server-rendered fresh.
// This is critical — ISR/CDN caching was stripping ?t= query params on mobile,
// causing guests to see the public (non-personalised) version of the page.
export const dynamic = 'force-dynamic';

type WeddingInfoRow = Database['public']['Tables']['wedding_info']['Row'];
export type WeddingInfoMap = Record<string, WeddingInfoRow>;

export default async function Home(props: { searchParams: Promise<{ t?: string }> }) {
  const searchParams = await props.searchParams;
  const supabase = await createClient();
  
  // Fetch dynamic content
  const { data: infoList } = await supabase
    .from('wedding_info')
    .select('*');

  // Convert array to a keyed object
  const infoData: WeddingInfoMap = (infoList || []).reduce((acc: WeddingInfoMap, item: WeddingInfoRow) => {
    acc[item.section] = item;
    return acc;
  }, {} as WeddingInfoMap);

  // Guests are recognised by an httpOnly cookie, set by proxy.ts from either
  // `?t=<token>` or a visit to /rsvp/<token>. `searchParams.t` is only a
  // fallback — the middleware normally strips it before we get here.
  const cookieToken = (await cookies()).get(GUEST_TOKEN_COOKIE)?.value;
  const token = cookieToken || searchParams.t;

  let ceremonyInvited = true;
  let isInvitedGuest = false;
  let hasDeclined = false;

  if (token) {
    // Use supabaseAdmin (service role) — the anon client is RLS-restricted
    // and won't read guests table without an authenticated admin session.
    const { data: guest } = await supabaseAdmin
      .from('guests')
      .select('ceremony_invited, rsvp_status')
      .eq('invite_token', token)
      .eq('is_active', true)
      .single();

    if (guest) {
      // Nudge: someone who hasn't replied yet is sent to their RSVP form
      // before they can browse the day-of details. Safe from looping — the
      // form itself offers no link back to the website.
      if (guest.rsvp_status === 'pending') {
        redirect(`/rsvp/${token}`);
      }
      isInvitedGuest = true;
      ceremonyInvited = guest.ceremony_invited;
      hasDeclined = guest.rsvp_status === 'declined';
    }
  }

  // Day-of logistics (event details, schedule, venue) are for people actually
  // coming — a guest who has declined keeps their link working but no longer
  // sees where and when to turn up.
  const showEventDetails = isInvitedGuest && !hasDeclined;

  // Gifting — shown to any recognised guest, but a decliner only sees it when
  // the couple opted into `showOnDecline` (same rule as the RSVP page, so the
  // one setting governs both places).
  let giftingInfo: { heading: string; message: string; paymentLink: string } | null = null;
  if (isInvitedGuest) {
    try {
      const g = JSON.parse(infoData.gifting?.content || '{}');
      if (g.visible && (!hasDeclined || g.showOnDecline)) {
        giftingInfo = { heading: g.heading || 'Gifts & Registry', message: g.message || '', paymentLink: g.paymentLink || '' };
      }
    } catch { /* hidden if malformed */ }
  }

  // Parse gallery photos
  let galleryPhotos: { url: string; caption?: string }[] = [];
  try {
    const parsed = JSON.parse(infoData.gallery?.content || '[]');
    if (Array.isArray(parsed)) galleryPhotos = parsed.filter((p: any) => p.url);
  } catch { /* empty gallery */ }

  return <LandingClient infoData={infoData} ceremonyInvited={ceremonyInvited} showEventDetails={showEventDetails} giftingInfo={giftingInfo} galleryPhotos={galleryPhotos} />;
}
