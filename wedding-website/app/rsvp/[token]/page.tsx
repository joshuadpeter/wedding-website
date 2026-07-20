import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabase';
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

  const partner1 = coupleInfo?.title || 'Joshua';
  const partner2 = coupleInfo?.content || 'Sasha';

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

  // Set a persistent cookie so the landing page shows personalised content
  // even when the guest navigates without ?t= in the URL
  const cookieStore = await cookies();
  cookieStore.set('guest_token', token, {
    httpOnly: false,
    secure: true,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 180, // 180 days
    path: '/',
  });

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
  const rsvpContentDefaults = {
    greeting: 'Hello {name}, please let us know if you can make it!',
    acceptLabel: 'Joyfully Accept',
    declineLabel: 'Regretfully Decline',
    messagePlaceholder: 'Leave a note or song request...',
    thankYouTitle: 'Thank You, {name}!',
    thankYouBody: "Your RSVP has been recorded. We can't wait to celebrate with you!",
    submitLabel: 'Submit RSVP',
    declineTitle: "We'll Miss You, {name}!",
    declineBody: "Thank you for letting us know. We're sorry you won't be able to make it and hope to celebrate with you another time.",
    attendingQuestion: 'Will you be attending?',
    partyTitle: 'Who will be joining you?',
    partyHint: 'Please confirm who from your party will be attending.',
    soloMessage: 'This invitation has been reserved exclusively for you. We look forward to celebrating with you!',
    backgroundUrl: '',
  };
  let rsvpContent = rsvpContentDefaults;
  try {
    const parsed = JSON.parse(infoMap.rsvp_content?.content || '{}');
    rsvpContent = { ...rsvpContentDefaults, ...parsed };
  } catch { /* use defaults */ }

  // Fetch gifting info (only rendered on RSVP confirmation screen)
  let giftingInfo: { heading: string; message: string; paymentLink: string; showOnDecline: boolean } | null = null;
  try {
    const g = JSON.parse(infoMap.gifting?.content || '{}');
    if (g.visible) {
      giftingInfo = { heading: g.heading || 'Gifts & Registry', message: g.message || '', paymentLink: g.paymentLink || '', showOnDecline: g.showOnDecline ?? false };
    }
  } catch { /* hidden */ }

  const { guest_members: rawMembers, ...guestData } = guest;
  // Only pass active members to the RSVP form
  const members = (rawMembers || []).filter((m: any) => m.is_active !== false);

  return (
    <RSVPClient
      guest={guestData}
      members={members}
      token={token}
      ceremonyInvited={guest.ceremony_invited}
      ceremonyTime={ceremonyTime}
      receptionTime={receptionTime}
      venueName={infoMap.venue?.title || 'Venue Name'}
      rsvpExpired={rsvpExpired}
      expiryMessage={expiryMessage}
      rsvpContent={rsvpContent}
      giftingInfo={giftingInfo}
      backgroundUrl={rsvpContent.backgroundUrl}
    />
  );
}
