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
  const cocktailTime = parseEventTime(infoMap.cocktail?.content, '5:00 PM');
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
    attending_ceremony: guest.attending_ceremony,
  };
  // Only pass active members to the RSVP form
  const activeMembers = (guest.guest_members || []).filter((m: any) => m.is_active !== false);
  const members = activeMembers.map((m: any) => ({
    id: m.id,
    first_name: m.first_name,
    last_name: m.last_name,
    // Drives whether the form lets them correct this name.
    added_by_guest: m.added_by_guest ?? false,
    is_attending: m.is_attending,
  }));

  // Seating (Phase 8): show this guest their table(s) on the confirmation screen,
  // but only once the admin has flipped the "Seats visible" toggle.
  const seatingVisible = infoMap.seating_visible?.content === 'true';
  let seatingInfo: { assignments: { name: string; table: string }[]; sameTable: string | null } | null = null;
  if (seatingVisible) {
    const memberIds = activeMembers.map((m: any) => m.id);
    const orFilter = [`guest_id.eq.${guest.id}`];
    if (memberIds.length) orFilter.push(`guest_member_id.in.(${memberIds.join(',')})`);
    const { data: seatRows } = await supabaseAdmin
      .from('seat_assignments')
      .select('table_id, guest_id, guest_member_id')
      .or(orFilter.join(','));

    if (seatRows && seatRows.length) {
      const tableIds = [...new Set(seatRows.map((r: any) => r.table_id))];
      const { data: tbls } = await supabaseAdmin.from('seating_tables').select('id, name').in('id', tableIds);
      const nameById = new Map((tbls || []).map((t: any) => [t.id, t.name]));
      const tableForGuest = seatRows.find((r: any) => r.guest_id === guest.id)?.table_id;
      const tableForMember = new Map(
        seatRows.filter((r: any) => r.guest_member_id).map((r: any) => [r.guest_member_id, r.table_id]),
      );

      const assignments: { name: string; table: string }[] = [];
      if (tableForGuest && nameById.get(tableForGuest)) {
        assignments.push({ name: `${guest.first_name} ${guest.last_name}`.trim(), table: nameById.get(tableForGuest)! });
      }
      for (const m of activeMembers) {
        if (m.is_attending !== true) continue; // only seat people actually coming
        const t = tableForMember.get(m.id);
        if (t && nameById.get(t)) assignments.push({ name: `${m.first_name} ${m.last_name || ''}`.trim(), table: nameById.get(t)! });
      }
      if (assignments.length) {
        const uniqueTables = [...new Set(assignments.map(a => a.table))];
        seatingInfo = { assignments, sameTable: uniqueTables.length === 1 ? uniqueTables[0] : null };
      }
    }
  }

  return (
    <RSVPClient
      guest={guestData}
      members={members}
      token={token}
      ceremonyInvited={guest.ceremony_invited}
      ceremonyTime={ceremonyTime}
      cocktailTime={cocktailTime}
      receptionTime={receptionTime}
      venueName={infoMap.venue?.title || 'Venue Name'}
      weddingDate={infoMap.wedding_date?.title || ''}
      rsvpExpired={rsvpExpired}
      expiryMessage={expiryMessage}
      rsvpContent={rsvpContent}
      giftingInfo={giftingInfo}
      backgroundUrl={rsvpContent.backgroundUrl}
      seatingInfo={seatingInfo}
    />
  );
}
