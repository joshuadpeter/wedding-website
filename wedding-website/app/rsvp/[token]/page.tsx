import { notFound } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase';
import { RSVP_CONTENT_DEFAULTS, GIFTING_DEFAULTS } from '@/lib/settings-defaults';
import { parseJsonSection } from '@/lib/wedding-info';
import RSVPClient from './RSVPClient';

// Ensure the page is dynamically rendered since tokens are unique
export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ token: string }>;
};

// Helper to safely parse JSON event data
function parseEventTime(content: string | undefined, fallback: string): string {
  if (!content) return fallback;
  try {
    const parsed = JSON.parse(content);
    return parsed.time || fallback;
  } catch {
    return content; // Legacy plain string format
  }
}

export async function generateMetadata({ params }: Props) {
  const { data: coupleInfo } = await supabaseAdmin
    .from('wedding_info')
    .select('title, content')
    .eq('section', 'couple')
    .single();

  const partner1 = coupleInfo?.title || 'Partner One';
  const partner2 = coupleInfo?.content || 'Partner Two';

  return {
    title: `RSVP | ${partner1} & ${partner2}`,
    description: 'Please RSVP to our wedding.',
  };
}

export default async function RSVPPage({ params }: Props) {
  const token = (await params).token;

  // Verify the token and fetch guest details with party members
  const { data: guest, error } = await supabaseAdmin
    .from('guests')
    .select('*, guest_members(*)')
    .eq('invite_token', token)
    .eq('is_active', true)
    .order('sort_order', { referencedTable: 'guest_members', ascending: true })
    .single();

  if (error || !guest) {
    console.error('Invalid token:', token, error);
    notFound();
  }

  // Atomically increment access count
  await supabaseAdmin.rpc('increment_access_count', { guest_id: guest.id });

  // Fetch dynamic wedding info
  const { data: infoList } = await supabaseAdmin
    .from('wedding_info')
    .select('*');

  const infoMap = (infoList || []).reduce<Record<string, any>>((acc, item) => {
    acc[item.section] = item;
    return acc;
  }, {});

  // Parse event times
  const ceremonyTime = parseEventTime(infoMap.ceremony?.content, '4:00 PM');
  const receptionTime = parseEventTime(infoMap.reception?.content, '6:30 PM');

  // Check RSVP expiry
  const rsvpExpired = guest.token_expires_at
    ? new Date(guest.token_expires_at) < new Date()
    : false;

  // Get the admin-editable expiry message
  const expiryMessage = infoMap.rsvp_expired?.content || 
    "We're sorry, the RSVP deadline for this invitation has passed. If you need to make changes, please contact us directly.";

  // Fetch configurable RSVP page content (with defaults)
  const rsvpContent = parseJsonSection(infoMap.rsvp_content?.content, RSVP_CONTENT_DEFAULTS);

  // Fetch gifting info (only rendered on RSVP confirmation screen)
  let giftingInfo: { heading: string; message: string; paymentLink: string; showOnDecline: boolean } | null = null;
  try {
    const g = JSON.parse(infoMap.gifting?.content || '{}');
    if (g.visible) {
      giftingInfo = { heading: g.heading || GIFTING_DEFAULTS.heading, message: g.message || '', paymentLink: g.paymentLink || '', showOnDecline: g.showOnDecline ?? false };
    }
  } catch { /* hidden */ }

  // Ship only the fields the form renders — internal/admin data (tag,
  // table_assignment, access_count, email, dietary notes, …) stays server-side.
  const guestData = {
    first_name: guest.first_name,
    last_name: guest.last_name,
    party_size: guest.party_size,
    rsvp_status: guest.rsvp_status,
    attending_count: guest.attending_count,
    message: guest.message,
    token_expires_at: guest.token_expires_at,
  };
  // Only pass active members to the RSVP form
  const members = (guest.guest_members || [])
    .filter((m: any) => m.is_active !== false)
    .map((m: any) => ({
      id: m.id,
      first_name: m.first_name,
      last_name: m.last_name,
      is_attending: m.is_attending,
    }));

  return (
    <RSVPClient
      guest={guestData}
      members={members}
      token={token}
      ceremonyInvited={guest.ceremony_invited}
      ceremonyTime={ceremonyTime}
      receptionTime={receptionTime}
      venueName={infoMap.venue?.title || 'Venue Name'}
      weddingDate={infoMap.wedding_date?.title || ''}
      rsvpExpired={rsvpExpired}
      expiryMessage={expiryMessage}
      rsvpContent={rsvpContent}
      giftingInfo={giftingInfo}
      backgroundUrl={rsvpContent.backgroundUrl}
    />
  );
}
