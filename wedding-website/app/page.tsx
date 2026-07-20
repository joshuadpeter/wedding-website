import { createClient } from '@/utils/supabase/server';
import { cookies } from 'next/headers';
import LandingClient from './LandingClient';
import type { Database } from '@/lib/database.types';

export const dynamic = 'force-dynamic'; // Always server-render fresh — token in ?t= must never be cached away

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

  // If a guest token is provided (URL param or persistent cookie), look up their status
  let ceremonyInvited = true;
  let isInvitedGuest = false;

  // Prefer ?t= URL param, fall back to cookie set at RSVP time
  const cookieStore = await cookies();
  const tokenFromCookie = cookieStore.get('guest_token')?.value;
  const guestToken = searchParams.t || tokenFromCookie;

  if (guestToken) {
    const { data: guest } = await supabase
      .from('guests')
      .select('ceremony_invited')
      .eq('invite_token', guestToken)
      .eq('is_active', true)
      .single();
    
    if (guest) {
      isInvitedGuest = true;
      ceremonyInvited = guest.ceremony_invited;
    }
  }

  // Gifting info — only passed to client when the visitor is an authenticated guest
  // This means the data is never in the HTML or JS bundle for public/anonymous visitors.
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
