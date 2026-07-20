import { readFile } from 'fs/promises';
import { join } from 'path';
import { supabaseAdmin } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

type GuestRow = Database['public']['Tables']['guests']['Row'];
type MemberRow = Database['public']['Tables']['guest_members']['Row'];

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Font caching — loaded once per cold start, reused across requests
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

let fontCache: { cormorant: Buffer; cormorantBold: Buffer; greatVibes: Buffer } | null = null;

export async function loadFonts() {
  if (fontCache) return fontCache;
  const fontsDir = join(process.cwd(), 'public/fonts');
  const [cormorant, cormorantBold, greatVibes] = await Promise.all([
    readFile(join(fontsDir, 'CormorantGaramond-Regular.ttf')),
    readFile(join(fontsDir, 'CormorantGaramond-SemiBold.ttf')),
    readFile(join(fontsDir, 'GreatVibes-Regular.ttf')),
  ]);
  fontCache = { cormorant, cormorantBold, greatVibes };
  return fontCache;
}

export function getFontConfig(fonts: Awaited<ReturnType<typeof loadFonts>>) {
  return [
    { name: 'Cormorant', data: fonts.cormorant, weight: 400 as const, style: 'normal' as const },
    { name: 'CormorantBold', data: fonts.cormorantBold, weight: 600 as const, style: 'normal' as const },
    { name: 'GreatVibes', data: fonts.greatVibes, weight: 400 as const, style: 'normal' as const },
  ];
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Background image caching — fetched once from Supabase, reused
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

const bgCache: Record<string, string> = {};

/** Convert a URL to a base64 data URL so Satori doesn't re-fetch it */
export async function getImageAsDataUrl(imageUrl: string): Promise<string> {
  if (bgCache[imageUrl]) return bgCache[imageUrl];
  try {
    const res = await fetch(imageUrl);
    const buffer = Buffer.from(await res.arrayBuffer());
    const contentType = res.headers.get('content-type') || 'image/png';
    const dataUrl = `data:${contentType};base64,${buffer.toString('base64')}`;
    bgCache[imageUrl] = dataUrl;
    return dataUrl;
  } catch {
    return '';
  }
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Wedding info + template config
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export interface InviteTemplateConfig {
  page1ImageUrl: string;
  page2ImageUrl: string;
  guestNameX: number;
  guestNameY: number;
  guestNameFontSize: number;
  guestNameColor: string;
  qrX: number;
  qrY: number;
  qrSize: number;
  memberListX: number;
  memberListY: number;
  rsvpByX: number;
  rsvpByY: number;
  rsvpByFontSize: number;
  rsvpByColor: string;
}

export interface GiftingConfig {
  visible: boolean;
  showOnDecline: boolean;
  heading: string;
  message: string;
  paymentLink: string;
}

export interface WeddingConfig {
  partner1: string;
  partner2: string;
  weddingDate: string;
  ceremonyTime: string;
  cocktailTime: string;
  receptionTime: string;
  guestArrivalTime: string;
  venueName: string;
  venueAddress: string;
  template: InviteTemplateConfig;
  gifting: GiftingConfig;
}

const DEFAULT_TEMPLATE: InviteTemplateConfig = {
  page1ImageUrl: '', page2ImageUrl: '',
  guestNameX: 50, guestNameY: 30, guestNameFontSize: 48, guestNameColor: '#1a2844',
  qrX: 50, qrY: 50, qrSize: 200,
  memberListX: 50, memberListY: 30,
  rsvpByX: 50, rsvpByY: 40, rsvpByFontSize: 24, rsvpByColor: '#1a2844',
};

export async function fetchWeddingConfig(): Promise<WeddingConfig> {
  const { data: infoList } = await supabaseAdmin
    .from('wedding_info')
    .select('section, title, content');

  const info: Record<string, { title: string; content: string }> = {};
  for (const row of infoList || []) {
    info[row.section] = { title: row.title, content: row.content };
  }

  let ceremonyTime = '2:00 PM';
  let guestArrivalTime = '';
  try {
    const parsed = JSON.parse(info.ceremony?.content || '{}');
    ceremonyTime = parsed.time || '2:00 PM';
    guestArrivalTime = parsed.arrivalTime || '';
  } catch { /* default */ }
  // Fall back to ceremony time if no separate arrival time is set
  if (!guestArrivalTime) guestArrivalTime = ceremonyTime;

  let cocktailTime = '5:00 PM';
  try {
    const parsed = JSON.parse(info.cocktail?.content || '{}');
    cocktailTime = parsed.time || '5:00 PM';
  } catch { /* default */ }

  let receptionTime = '5:00 PM';
  try {
    const parsed = JSON.parse(info.reception?.content || '{}');
    receptionTime = parsed.time || '5:00 PM';
  } catch { /* default */ }

  let template = { ...DEFAULT_TEMPLATE };
  try {
    template = { ...template, ...JSON.parse(info.invite_template?.content || '{}') };
  } catch { /* default */ }

  let gifting: GiftingConfig = {
    visible: false, showOnDecline: false,
    heading: 'Gifts & Registry', message: '', paymentLink: '',
  };
  try {
    gifting = { ...gifting, ...JSON.parse(info.gifting?.content || '{}') };
  } catch { /* default */ }

  return {
    partner1: info.couple?.title || 'Partner 1',
    partner2: info.couple?.content || 'Partner 2',
    weddingDate: info.wedding_date?.title || 'October 10, 2026',
    ceremonyTime,
    cocktailTime,
    receptionTime,
    guestArrivalTime,
    venueName: info.venue?.title || 'Venue Name',
    venueAddress: info.venue?.content || 'Address',
    template,
    gifting,
  };
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Guest + members fetch
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export type GuestWithMembers = GuestRow & { guest_members: MemberRow[] };

export async function fetchGuestByToken(token: string): Promise<GuestWithMembers | null> {
  const { data: guest } = await supabaseAdmin
    .from('guests')
    .select('*, guest_members(*)')
    .eq('invite_token', token)
    .single();

  if (!guest) return null;

  // Filter to active (non-deleted) members
  const activeMembers = (guest.guest_members || []).filter((m: MemberRow) => m.is_active);
  return { ...guest, guest_members: activeMembers };
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Guest name string builder
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

const MAX_NAMES_SHOWN = 4;

/**
 * Builds the guest name string for the invite.
 * 
 * Solo: "Joshua Smith"
 * 2 named: "Joshua & Sasha"  
 * 3 named: "Joshua, Sasha & Amanda"
 * 4 named: "Joshua, Sasha, Amanda & Mark"
 * 5+ named: "Joshua, Sasha, Amanda & 2 others"
 * Mixed (named + unnamed): "Joshua Smith & Guest" / "Joshua, Sasha & 1 Guest"
 */
export function buildGuestNameString(
  guest: GuestRow,
  members: MemberRow[]
): string {
  const primaryName = `${guest.first_name} ${guest.last_name}`.trim();

  if (guest.party_size <= 1 && members.length === 0) {
    return primaryName;
  }

  // Collect all names: primary + named members
  const namedMembers = members
    .filter(m => m.first_name?.trim())
    .map(m => m.first_name!.trim());

  const allNames = [guest.first_name, ...namedMembers];
  const totalPartySize = guest.party_size;
  const unnamedCount = Math.max(0, totalPartySize - 1 - namedMembers.length);

  if (allNames.length <= MAX_NAMES_SHOWN && unnamedCount === 0) {
    // All fit: "A, B & C"
    if (allNames.length === 1) return primaryName;
    if (allNames.length === 2) return `${allNames[0]} & ${allNames[1]}`;
    const last = allNames.pop()!;
    return `${allNames.join(', ')} & ${last}`;
  }

  if (allNames.length > MAX_NAMES_SHOWN) {
    // Too many named: "A, B, C & N others"
    const shown = allNames.slice(0, MAX_NAMES_SHOWN - 1);
    const remaining = allNames.length - shown.length + unnamedCount;
    return `${shown.join(', ')} & ${remaining} others`;
  }

  // Has unnamed guests: "Joshua Smith & Guest" or "Joshua, Sasha & 2 Guests"
  const guestWord = unnamedCount === 1 ? 'Guest' : 'Guests';
  if (allNames.length === 1) {
    return `${primaryName} & ${unnamedCount} ${guestWord}`;
  }
  return `${allNames.join(', ')} & ${unnamedCount} ${guestWord}`;
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   QR code generation (server-side)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export async function generateQrDataUrl(rsvpUrl: string, size: number = 200): Promise<string> {
  const QRCode = await import('qrcode');
  return QRCode.toDataURL(rsvpUrl, {
    width: size,
    margin: 1,
    color: { dark: '#1a2844', light: '#ffffff' },
    errorCorrectionLevel: 'M',
  });
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Dimensions
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export function getInviteDimensions(printedInvite: boolean) {
  return printedInvite
    ? { width: 1500, height: 2100 }  // 5×7 at 300dpi
    : { width: 1080, height: 1920 }; // 9:16 digital
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Date formatting
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export function formatDeadline(tokenExpiresAt: string | null): string | null {
  if (!tokenExpiresAt) return null;
  try {
    const d = new Date(tokenExpiresAt);
    const months = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];
    const day = d.getDate();
    const suffix = day === 1 || day === 21 || day === 31 ? 'st'
      : day === 2 || day === 22 ? 'nd'
      : day === 3 || day === 23 ? 'rd' : 'th';
    return `${months[d.getMonth()]} ${day}${suffix} ${d.getFullYear()}`;
  } catch {
    return null;
  }
}
