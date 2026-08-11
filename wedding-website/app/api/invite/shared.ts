/**
 * Shared types and constants for the invite system.
 * This file is safe to import from both client and server components.
 */

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   TextLayer — dynamic, type-based layer system (v2)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export type LayerType =
  | 'partner1' | 'partner2' | 'wedding_date' | 'ceremony_time'
  | 'venue_name' | 'venue_address' | 'rsvp_deadline'
  | 'guest_name' | 'party_heading' | 'party_members'
  | 'qr_code' | 'gifting' | 'divider' | 'exclusivity_note'
  | 'invite_line_1' | 'invite_line_2' | 'invite_line_3'
  | 'reception_text' | 'scan_to_rsvp'
  | 'text';

export type DateFormat =
  | 'default'
  | 'month_day_year'          // October 10, 2026
  | 'day_month_year'          // 10 October 2026
  | 'weekday_month_day_year'  // Saturday, October 10, 2026
  | 'short_month_day_year'    // Oct 10, 2026
  | 'day_short_month_year';   // 10 Oct 2026

export const DATE_FORMAT_OPTIONS: { value: DateFormat; label: string; example: string }[] = [
  { value: 'default',                label: 'As entered',             example: 'June 14, 2025' },
  { value: 'month_day_year',         label: 'Month Day, Year',        example: 'June 14, 2025' },
  { value: 'day_month_year',         label: 'Day Month Year',         example: '14 June 2025' },
  { value: 'weekday_month_day_year', label: 'Weekday, Month Day, Year', example: 'Saturday, June 14, 2025' },
  { value: 'short_month_day_year',   label: 'Short Month Day, Year',  example: 'Jun 14, 2025' },
  { value: 'day_short_month_year',   label: 'Day Short Month Year',   example: '14 Jun 2025' },
];

export type DividerStyle = 'solid' | 'dashed' | 'dotted' | 'double' | 'ornament_classic' | 'ornament_scroll' | 'ornament_floral';

export const DIVIDER_STYLE_OPTIONS: { value: DividerStyle; label: string }[] = [
  { value: 'solid', label: 'Solid Line' },
  { value: 'dashed', label: 'Dashed Line' },
  { value: 'dotted', label: 'Dotted Line' },
  { value: 'double', label: 'Double Line' },
  { value: 'ornament_classic', label: '❧ Classic Ornament' },
  { value: 'ornament_scroll', label: '✦ Scroll Ornament' },
  { value: 'ornament_floral', label: '❀ Floral Ornament' },
];

export interface TextLayer {
  id: string;
  label: string;
  type: LayerType;
  text?: string;
  fontFamily: 'Cormorant' | 'CormorantBold' | 'GreatVibes' | 'PlayfairDisplay' | 'Lora';
  fontSize: number;
  color: string;
  letterSpacing: string;
  textTransform: 'uppercase' | 'lowercase' | 'none';
  textAlign: 'center' | 'left' | 'right';
  /** Horizontal position as fraction of width (0=left, 0.5=center, 1=right) */
  x: number;
  /** Vertical position as fraction of height (0=top, 1=bottom) */
  y: number;
  /** Date display format (only used for wedding_date and rsvp_deadline layers) */
  dateFormat?: DateFormat;
  /** Body text size as fraction of width (only for gifting layer, default 0.015) */
  bodyFontSize?: number;
  /** Divider width as fraction of width (default 0.15) */
  dividerWidth?: number;
  /** Divider thickness in pixels (default 1) */
  dividerThickness?: number;
  /** Divider visual style (default 'solid') */
  dividerStyle?: DividerStyle;
  /** @deprecated Kept for backwards-compat migration. Layers now use absolute x/y. */
  marginTop?: number;
}

/** All available layer types with human-readable labels */
export const LAYER_TYPE_OPTIONS: { value: LayerType; label: string; group: string }[] = [
  { value: 'text', label: 'Custom Text', group: 'Text' },
  { value: 'partner1', label: 'Partner 1 Name', group: 'From Settings' },
  { value: 'partner2', label: 'Partner 2 Name', group: 'From Settings' },
  { value: 'wedding_date', label: 'Wedding Date', group: 'From Settings' },
  { value: 'ceremony_time', label: 'Ceremony / Arrival Time', group: 'From Settings' },
  { value: 'venue_name', label: 'Venue Name', group: 'From Settings' },
  { value: 'venue_address', label: 'Venue Address', group: 'From Settings' },
  { value: 'rsvp_deadline', label: 'RSVP Deadline', group: 'From Settings' },
  { value: 'guest_name', label: 'Guest Name', group: 'Guest Data' },
  { value: 'party_heading', label: 'Party Heading ("&")', group: 'Guest Data' },
  { value: 'party_members', label: 'Party Member Names', group: 'Guest Data' },
  { value: 'exclusivity_note', label: 'Exclusivity Note', group: 'Guest Data' },
  { value: 'qr_code', label: 'QR Code', group: 'Special' },
  { value: 'gifting', label: 'Gifting / Registry', group: 'Special' },
  { value: 'divider', label: 'Divider Line', group: 'Special' },
];

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Default Layer Arrays
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

function layer(partial: Partial<TextLayer> & Pick<TextLayer, 'id' | 'label' | 'type'>): TextLayer {
  return {
    fontFamily: 'Cormorant',
    fontSize: 0.02,
    color: '#1a2844',
    letterSpacing: '0em',
    textTransform: 'none',
    textAlign: 'center',
    x: 0.5,
    y: 0.5,
    ...partial,
  };
}

export const DEFAULT_P1_LAYERS: TextLayer[] = [
  layer({ id: 'p1-01', label: 'Couple Name 1', type: 'partner1', fontSize: 0.052, letterSpacing: '0.18em', textTransform: 'uppercase', x: 0.5, y: 0.20 }),
  layer({ id: 'p1-02', label: 'Ampersand', type: 'text', text: '&', fontFamily: 'GreatVibes', fontSize: 0.07, x: 0.5, y: 0.25 }),
  layer({ id: 'p1-03', label: 'Couple Name 2', type: 'partner2', fontSize: 0.052, letterSpacing: '0.18em', textTransform: 'uppercase', x: 0.5, y: 0.30 }),
  layer({ id: 'p1-04', label: 'Invite Line 1', type: 'text', text: 'together with their families', fontSize: 0.016, color: '#2c3e5a', letterSpacing: '0.25em', textTransform: 'uppercase', x: 0.5, y: 0.36 }),
  layer({ id: 'p1-05', label: 'Invite Line 2', type: 'text', text: 'invite {guest_name}', fontSize: 0.016, color: '#2c3e5a', letterSpacing: '0.25em', textTransform: 'uppercase', x: 0.5, y: 0.38 }),
  layer({ id: 'p1-06', label: 'Invite Line 3', type: 'text', text: 'to celebrate their wedding', fontSize: 0.016, color: '#2c3e5a', letterSpacing: '0.25em', textTransform: 'uppercase', x: 0.5, y: 0.40 }),
  layer({ id: 'p1-07', label: 'Wedding Date', type: 'wedding_date', fontSize: 0.035, letterSpacing: '0.1em', textTransform: 'uppercase', x: 0.5, y: 0.46 }),
  layer({ id: 'p1-08', label: 'Venue Name', type: 'venue_name', fontFamily: 'CormorantBold', fontSize: 0.026, letterSpacing: '0.18em', textTransform: 'uppercase', x: 0.5, y: 0.50 }),
  layer({ id: 'p1-09', label: 'Venue Address', type: 'venue_address', fontSize: 0.017, color: '#2c3e5a', letterSpacing: '0.18em', textTransform: 'uppercase', x: 0.5, y: 0.53 }),
  layer({ id: 'p1-10', label: 'Time', type: 'ceremony_time', fontSize: 0.045, letterSpacing: '0.08em', x: 0.5, y: 0.58 }),
  layer({ id: 'p1-11', label: 'Reception Text', type: 'text', text: 'reception to follow', fontFamily: 'GreatVibes', fontSize: 0.038, color: '#2c3e5a', x: 0.5, y: 0.62 }),
  layer({ id: 'p1-12', label: 'RSVP Deadline', type: 'rsvp_deadline', fontSize: 0.015, color: '#2c3e5a', letterSpacing: '0.2em', textTransform: 'uppercase', x: 0.5, y: 0.67 }),
];

export const DEFAULT_P2_LAYERS: TextLayer[] = [
  layer({ id: 'p2-01', label: 'Guest Name', type: 'guest_name', fontFamily: 'CormorantBold', fontSize: 0.035, letterSpacing: '0.15em', textTransform: 'uppercase', x: 0.5, y: 0.22 }),
  // A single "&" gains nothing from letter spacing — and trailing spacing on a
  // one-glyph line pushes it off centre — so this one stays at normal.
  layer({ id: 'p2-02', label: 'Party Heading', type: 'party_heading', fontSize: 0.03, color: '#2c3e5a', textTransform: 'uppercase', x: 0.5, y: 0.27 }),
  layer({ id: 'p2-03', label: 'Party Members', type: 'party_members', fontSize: 0.022, letterSpacing: '0.12em', x: 0.5, y: 0.32 }),
  layer({ id: 'p2-04', label: 'QR Code', type: 'qr_code', fontSize: 0.3, x: 0.5, y: 0.45 }),
  layer({ id: 'p2-05', label: 'Scan to RSVP', type: 'text', text: 'scan to rsvp', fontSize: 0.016, color: '#2c3e5a', letterSpacing: '0.2em', textTransform: 'uppercase', x: 0.5, y: 0.58 }),
  layer({ id: 'p2-06', label: 'RSVP Deadline', type: 'rsvp_deadline', fontSize: 0.015, color: '#2c3e5a', letterSpacing: '0.2em', textTransform: 'uppercase', x: 0.5, y: 0.62 }),
  layer({ id: 'p2-07', label: 'Gifting', type: 'gifting', fontFamily: 'CormorantBold', fontSize: 0.022, letterSpacing: '0.18em', textTransform: 'uppercase', x: 0.5, y: 0.72 }),
];

/**
 * Vertical gaps inside the guest-name group (name → heading → member names),
 * as fractions of the page height.
 *
 * Shared because the group is rendered twice — once by the server for the real
 * invite, once by the admin editor for the live preview. Kept here so the two
 * can't drift apart and quietly disagree about the layout.
 */
export const GROUP_GAPS = {
  /** Guest name → "&" heading. */
  heading: 0.004,
  /** Heading → the first member name. */
  members: 0.003,
} as const;

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Date formatting helper
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const SHORT_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const WEEKDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

/** Try to parse a date string, stripping ordinal suffixes (1st, 2nd, etc.) */
function parseDateString(str: string): Date | null {
  const cleaned = str.replace(/(\d+)(st|nd|rd|th)/gi, '$1');
  const d = new Date(cleaned);
  return isNaN(d.getTime()) ? null : d;
}

/** Format a date string according to the given DateFormat */
export function formatDateDisplay(dateStr: string, format?: DateFormat): string {
  if (!format || format === 'default') return dateStr;
  const d = parseDateString(dateStr);
  if (!d) return dateStr; // unparseable — return as-is

  const day = d.getDate();
  const month = MONTHS[d.getMonth()];
  const shortMonth = SHORT_MONTHS[d.getMonth()];
  const year = d.getFullYear();
  const weekday = WEEKDAYS[d.getDay()];

  switch (format) {
    case 'month_day_year':         return `${month} ${day}, ${year}`;
    case 'day_month_year':         return `${day} ${month} ${year}`;
    case 'weekday_month_day_year': return `${weekday}, ${month} ${day}, ${year}`;
    case 'short_month_day_year':   return `${shortMonth} ${day}, ${year}`;
    case 'day_short_month_year':   return `${day} ${shortMonth} ${year}`;
    default:                       return dateStr;
  }
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Layer content resolver
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export interface LayerContext {
  partner1Name: string;
  partner2Name: string;
  weddingDate: string;
  ceremonyTime: string;
  venueName: string;
  venueAddress: string;
  guestName: string;
  /** Whether this guest is invited to the ceremony, not the reception only. */
  ceremonyInvited: boolean;
  partyMembers: string[];
  rsvpDeadline: string | null;
  giftingHeading: string;
  giftingMessage: string;
  giftingPaymentLink: string;
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Template variables
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export const TEMPLATE_VARIABLES: { token: string; label: string; example: string }[] = [
  { token: '{guest_name}',     label: 'Guest Name',      example: 'John & Jane Smith' },
  { token: '{partner1}',       label: 'Partner 1',       example: 'Alex' },
  { token: '{partner2}',       label: 'Partner 2',       example: 'Jordan' },
  { token: '{wedding_date}',   label: 'Wedding Date',    example: 'June 14, 2025' },
  { token: '{ceremony_time}',  label: 'Ceremony Time',   example: '2:00 PM' },
  { token: '{venue_name}',     label: 'Venue Name',      example: 'The Grand Ballroom' },
  { token: '{venue_address}',  label: 'Venue Address',   example: '123 Celebration Ave, Your City' },
  { token: '{rsvp_deadline}',  label: 'RSVP Deadline',   example: 'September 1st 2026' },
];

/** Replace {variable} placeholders in text with actual values from context. */
export function resolveTemplateVars(text: string, ctx: LayerContext): string {
  return text
    .replace(/\{guest_name\}/gi,     ctx.guestName)
    .replace(/\{partner1\}/gi,       ctx.partner1Name)
    .replace(/\{partner2\}/gi,       ctx.partner2Name)
    .replace(/\{wedding_date\}/gi,   ctx.weddingDate)
    .replace(/\{ceremony_time\}/gi,  ctx.ceremonyTime)
    .replace(/\{venue_name\}/gi,     ctx.venueName)
    .replace(/\{venue_address\}/gi,  ctx.venueAddress)
    .replace(/\{rsvp_deadline\}/gi,  ctx.rsvpDeadline || '');
}

export function resolveLayerContent(layer: TextLayer, ctx: LayerContext): string | null {
  // For special rendered types, text override is not applicable
  if (layer.type === 'party_members' || layer.type === 'qr_code' || layer.type === 'gifting' || layer.type === 'divider') {
    if (layer.type === 'party_members') return null;
    if (layer.type === 'qr_code') return null;
    if (layer.type === 'gifting') return null;
  }

  // If user has set a custom text override, resolve template vars and use it
  if (layer.text !== undefined && layer.text !== '') {
    return resolveTemplateVars(layer.text, ctx);
  }

  switch (layer.type) {
    case 'partner1':       return ctx.partner1Name;
    case 'partner2':       return ctx.partner2Name;
    case 'wedding_date':   return formatDateDisplay(ctx.weddingDate, layer.dateFormat);
    case 'ceremony_time':  return ctx.ceremonyTime;
    case 'venue_name':     return ctx.venueName;
    case 'venue_address':  return ctx.venueAddress;
    case 'rsvp_deadline': {
      if (!ctx.rsvpDeadline) return null;
      const formatted = formatDateDisplay(ctx.rsvpDeadline, layer.dateFormat);
      return `RSVP by ${formatted}`;
    }
    case 'guest_name':     return ctx.guestName;
    case 'party_heading':  return ctx.partyMembers.length > 0 ? '&' : null;
    case 'invite_line_1':  return 'together with their families';
    case 'invite_line_2':  return `invite ${ctx.guestName}`;
    case 'invite_line_3':  return 'to celebrate their wedding';
    // Nothing precedes the reception for a reception-only guest, so the line is
    // omitted rather than promising them something that isn't on their invite.
    case 'reception_text': return ctx.ceremonyInvited ? 'reception to follow' : null;
    case 'scan_to_rsvp':   return 'scan to rsvp';
    case 'exclusivity_note': return ctx.partyMembers.length > 0
      ? 'This invitation is exclusively for you and your party'
      : 'This invitation is exclusively for you';
    case 'text':           return layer.text || '';
    default:               return '';
  }
}

/** Returns the auto-populated default text for a layer type (ignores any user text override). */
export function resolveLayerDefault(layer: TextLayer, ctx: LayerContext): string | null {
  switch (layer.type) {
    case 'partner1':       return ctx.partner1Name;
    case 'partner2':       return ctx.partner2Name;
    case 'wedding_date':   return formatDateDisplay(ctx.weddingDate, layer.dateFormat);
    case 'ceremony_time':  return ctx.ceremonyTime;
    case 'venue_name':     return ctx.venueName;
    case 'venue_address':  return ctx.venueAddress;
    case 'rsvp_deadline': {
      if (!ctx.rsvpDeadline) return null;
      return `RSVP by ${formatDateDisplay(ctx.rsvpDeadline, layer.dateFormat)}`;
    }
    case 'guest_name':     return ctx.guestName;
    case 'party_heading':  return ctx.partyMembers.length > 0 ? '&' : null;
    case 'invite_line_1':  return 'together with their families';
    case 'invite_line_2':  return `invite ${ctx.guestName}`;
    case 'invite_line_3':  return 'to celebrate their wedding';
    case 'reception_text': return ctx.ceremonyInvited ? 'reception to follow' : null;
    case 'scan_to_rsvp':   return 'scan to rsvp';
    case 'exclusivity_note': return ctx.partyMembers.length > 0
      ? 'This invitation is exclusively for you and your party'
      : 'This invitation is exclusively for you';
    case 'text':           return '';
    default:               return '';
  }
}

export function resolveLayerPreview(l: TextLayer, ctx: Partial<LayerContext>): string {
  const fullCtx: LayerContext = {
    partner1Name: ctx.partner1Name || 'Partner 1',
    partner2Name: ctx.partner2Name || 'Partner 2',
    weddingDate: ctx.weddingDate || 'June 14, 2025',
    ceremonyTime: ctx.ceremonyTime || '2:00 PM',
    venueName: ctx.venueName || 'Venue Name',
    venueAddress: ctx.venueAddress || 'Address',
    guestName: ctx.guestName || 'John & Jane Smith',
    ceremonyInvited: ctx.ceremonyInvited ?? true,
    partyMembers: ctx.partyMembers || ['Jane Smith', 'Guest 1'],
    rsvpDeadline: ctx.rsvpDeadline || 'September 1st 2026',
    giftingHeading: ctx.giftingHeading || 'Gifts & Registry',
    giftingMessage: ctx.giftingMessage || '',
    giftingPaymentLink: ctx.giftingPaymentLink || '',
  };

  switch (l.type) {
    case 'party_members': return fullCtx.partyMembers.join(', ');
    case 'qr_code':       return '[QR Code]';
    case 'gifting': {
      const parts = [fullCtx.giftingHeading];
      if (fullCtx.giftingMessage) parts.push(fullCtx.giftingMessage.split(/\r?\n/)[0]);
      if (fullCtx.giftingPaymentLink) parts.push(fullCtx.giftingPaymentLink.split('\n')[0]);
      return parts.join(' · ');
    }
    default:              return resolveLayerContent(l, fullCtx) || '';
  }
}
