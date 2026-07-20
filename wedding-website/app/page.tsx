import { createClient } from '@/utils/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import LandingClient from './LandingClient';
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

  // If a guest token is provided via ?t=, look up their ceremony_invited status
  let ceremonyInvited = true;
  let isInvitedGuest = false;

  if (searchParams.t) {
    // Use supabaseAdmin (service role) — the anon client is RLS-restricted
    // and won't read guests table without an authenticated admin session.
    const { data: guest } = await supabaseAdmin
      .from('guests')
      .select('ceremony_invited')
      .eq('invite_token', searchParams.t)
      .eq('is_active', true)
      .single();
    
    if (guest) {
      isInvitedGuest = true;
      ceremonyInvited = guest.ceremony_invited;
    }
  }

  // Gifting info — only passed to client when the visitor is an authenticated guest
  let giftingInfo: { heading: string; message: string; paymentLink: string } | null = null;
  if (isInvitedGuest) {
    try {
      const g = JSON.parse(infoData.gifting?.content || '{}');
      if (g.visible) {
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

  return <LandingClient infoData={infoData} ceremonyInvited={ceremonyInvited} isInvitedGuest={isInvitedGuest} giftingInfo={giftingInfo} galleryPhotos={galleryPhotos} />;
}
