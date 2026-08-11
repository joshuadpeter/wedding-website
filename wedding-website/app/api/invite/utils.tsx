import { readFile } from 'fs/promises';
import { join } from 'path';
import { supabaseAdmin } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';
import type { TextLayer } from './shared';

type GuestRow = Database['public']['Tables']['guests']['Row'];
type MemberRow = Database['public']['Tables']['guest_members']['Row'];

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Font caching — loaded once per cold start, reused across requests
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

let fontCache: { cormorant: Buffer; cormorantBold: Buffer; greatVibes: Buffer; playfairDisplay: Buffer; lora: Buffer } | null = null;

export async function loadFonts() {
  if (fontCache) return fontCache;
  const fontsDir = join(process.cwd(), 'public/fonts');
  const [cormorant, cormorantBold, greatVibes, playfairDisplay, lora] = await Promise.all([
    readFile(join(fontsDir, 'CormorantGaramond-Regular.ttf')),
    readFile(join(fontsDir, 'CormorantGaramond-SemiBold.ttf')),
    readFile(join(fontsDir, 'GreatVibes-Regular.ttf')),
    readFile(join(fontsDir, 'PlayfairDisplay-Regular.ttf')),
    readFile(join(fontsDir, 'Lora-Regular.ttf')),
  ]);
  fontCache = { cormorant, cormorantBold, greatVibes, playfairDisplay, lora };
  return fontCache;
}

export function getFontConfig(fonts: Awaited<ReturnType<typeof loadFonts>>) {
  return [
    { name: 'Cormorant', data: fonts.cormorant, weight: 400 as const, style: 'normal' as const },
    { name: 'CormorantBold', data: fonts.cormorantBold, weight: 600 as const, style: 'normal' as const },
    { name: 'GreatVibes', data: fonts.greatVibes, weight: 400 as const, style: 'normal' as const },
    { name: 'PlayfairDisplay', data: fonts.playfairDisplay, weight: 400 as const, style: 'normal' as const },
    { name: 'Lora', data: fonts.lora, weight: 400 as const, style: 'normal' as const },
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
   Re-export shared types/constants (safe for client + server)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export {
  DEFAULT_P1_LAYERS,
  DEFAULT_P2_LAYERS,
  LAYER_TYPE_OPTIONS,
  DATE_FORMAT_OPTIONS,
  resolveLayerContent,
  resolveLayerPreview,
  formatDateDisplay,
} from './shared';

export type {
  TextLayer,
  LayerType,
  LayerContext,
  DateFormat,
} from './shared';

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Legacy per-element config (kept for backward compat)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export interface TextElementConfig {
  fontSizeMultiplier: number;
  color: string;
  marginTopMultiplier: number;
  fontFamily: 'Cormorant' | 'CormorantBold' | 'GreatVibes';
  letterSpacing: string;
  textTransform: 'uppercase' | 'none';
}

export interface InviteTemplateConfig {
  page1ImageUrl: string;
  page2ImageUrl: string;

  // ── v2 Dynamic Layers ──
  p1Layers?: TextLayer[];
  p2Layers?: TextLayer[];

  // ── v1 Legacy fields (kept for backward compat) ──
  coupleNameSize: number;
  ampersandSize: number;
  inviteTextSize: number;
  dateSize: number;
  venueNameSize: number;
  venueAddressSize: number;
  timeSize: number;
  receptionTextSize: number;
  rsvpDeadlineSize: number;
  primaryColor: string;
  secondaryColor: string;
  p2PrimaryNameSize: number;
  p2HeadingSize: number;
  p2MemberNameSize: number;
  p2ScanTextSize: number;
  p2RsvpSize: number;
  qrSizeMultiplier: number;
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

export const DEFAULT_TEMPLATE: InviteTemplateConfig = {
  page1ImageUrl: '', page2ImageUrl: '',

  // v2 layers (undefined = use defaults)
  p1Layers: undefined,
  p2Layers: undefined,

  // v1 Legacy multipliers
  coupleNameSize: 0.052,
  ampersandSize: 0.07,
  inviteTextSize: 0.016,
  dateSize: 0.035,
  venueNameSize: 0.026,
  venueAddressSize: 0.017,
  timeSize: 0.045,
  receptionTextSize: 0.038,
  rsvpDeadlineSize: 0.015,
  primaryColor: '#1a2844',
  secondaryColor: '#2c3e5a',
  p2PrimaryNameSize: 0.035,
  p2HeadingSize: 0.03,
  p2MemberNameSize: 0.022,
  p2ScanTextSize: 0.016,
  p2RsvpSize: 0.015,
  qrSizeMultiplier: 0.3,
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
    weddingDate: info.wedding_date?.title || '',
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
   Layer-to-JSX renderer (for ImageResponse / Satori)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

import type { LayerContext } from './shared';
import { resolveLayerContent, GROUP_GAPS, DEFAULT_P1_LAYERS, DEFAULT_P2_LAYERS } from './shared';

export interface RenderContext {
  layerCtx: LayerContext;
  width: number;
  height: number;
  /** Pre-generated QR code data URL (only needed for P2) */
  qrDataUrl?: string;
  /** Gifting config (only needed for P2) */
  gifting?: GiftingConfig;
}

/**
 * Build a LayerContext from WeddingConfig + guest data.
 */
export function buildLayerContext(
  config: WeddingConfig,
  opts: {
    guestName: string;
    memberNames: string[];
    deadline: string | null;
    displayTime?: string;
    /** Defaults to true — a reception-only guest is the exception. */
    ceremonyInvited?: boolean;
  }
): LayerContext {
  return {
    partner1Name: config.partner1,
    partner2Name: config.partner2,
    weddingDate: config.weddingDate,
    ceremonyTime: opts.displayTime || config.ceremonyTime,
    venueName: config.venueName,
    venueAddress: config.venueAddress,
    guestName: opts.guestName,
    ceremonyInvited: opts.ceremonyInvited ?? true,
    partyMembers: opts.memberNames,
    rsvpDeadline: opts.deadline,
    giftingHeading: config.gifting.heading,
    giftingMessage: config.gifting.message,
    giftingPaymentLink: config.gifting.paymentLink,
  };
}

/**
 * Render a single TextLayer to Satori-compatible JSX.
 * Uses absolute positioning via x/y (fractions of width/height).
 * Returns null if the layer resolves to empty (e.g. no deadline, no party members).
 */
/**
 * Renders a full layer list, grouping guest_name + party_heading +
 * party_members into ONE flowing column anchored at the guest_name layer.
 *
 * Why: those three used to be independently positioned at fixed y's, with the
 * members block centre-anchored — so a big party grew upward into the "and
 * party" heading, a small party left a hole, and a solo guest left a large
 * blank gap. Flowing them keeps the gaps consistent for any party size.
 * Each piece still uses its own layer's font/size/color settings; only the
 * heading/members x/y are ignored (they follow the guest name).
 *
 * Falls back to standalone rendering when there is no guest_name layer.
 */
export function renderLayersJsx(
  layers: TextLayer[],
  ctx: RenderContext,
): (React.ReactElement | null)[] {
  const { layerCtx, width, height } = ctx;
  const nameLayer = layers.find(l => l.type === 'guest_name');

  if (!nameLayer) return layers.map(l => renderLayerJsx(l, ctx));

  const headingLayer = layers.find(l => l.type === 'party_heading');
  const membersLayer = layers.find(l => l.type === 'party_members');
  const members = layerCtx.partyMembers;

  const nameFontSize = Math.round(width * nameLayer.fontSize);
  // Solo guests (no party): drop the name to the middle of the area the full
  // group would occupy, so it doesn't sit high above an empty block. The
  // members layer's y marks the extent of that reserved area.
  const anchorY = members.length === 0 && membersLayer
    ? (nameLayer.y + membersLayer.y) / 2
    : nameLayer.y;
  // Top-anchored group; offset up by ~half the name's line height so the guest
  // name itself sits where a centre-anchored render would put it.
  const groupStyle: React.CSSProperties = {
    position: 'absolute',
    left: Math.round(width * nameLayer.x),
    top: Math.round(height * anchorY - nameFontSize * 0.6),
    transform: 'translate(-50%, 0)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  };

  const textStyle = (l: TextLayer): React.CSSProperties => ({
    display: 'flex',
    fontSize: Math.round(width * l.fontSize),
    fontFamily: l.fontFamily,
    fontWeight: l.fontFamily === 'CormorantBold' ? 600 : 400,
    color: l.color,
    letterSpacing: l.letterSpacing,
    textTransform: l.textTransform,
  });

  // Resolved through resolveLayerContent, not read straight off the context, so
  // a custom text override on the name or heading layer is honoured here too.
  const nameText = resolveLayerContent(nameLayer, layerCtx);
  const headingText = headingLayer ? resolveLayerContent(headingLayer, layerCtx) : null;

  const group = (
    <div key={nameLayer.id} style={groupStyle}>
      <div style={textStyle(nameLayer)}>{nameText}</div>
      {members.length > 0 && headingLayer && headingText && (
        <div style={{ ...textStyle(headingLayer), marginTop: Math.round(height * GROUP_GAPS.heading) }}>
          {headingText}
        </div>
      )}
      {members.length > 0 && membersLayer && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: Math.round(height * GROUP_GAPS.members) }}>
          {members.map((name, i) => (
            <div key={i} style={{ ...textStyle(membersLayer), marginTop: i > 0 ? 6 : 0 }}>
              {name}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return layers.map(l => {
    if (l.type === 'guest_name') return group;
    if (l.type === 'party_heading' || l.type === 'party_members') return null; // consumed by the group
    return renderLayerJsx(l, ctx);
  });
}

export function renderLayerJsx(
  layer: TextLayer,
  ctx: RenderContext,
): React.ReactElement | null {
  const { layerCtx, width, height, qrDataUrl, gifting } = ctx;
  const fontSize = Math.round(width * layer.fontSize);
  const left = Math.round(width * layer.x);
  const top = Math.round(height * layer.y);

  // Anchor transform: center by default, adjust for left/right align
  const translateX = layer.textAlign === 'left' ? '0%' : layer.textAlign === 'right' ? '-100%' : '-50%';

  const absStyle: React.CSSProperties = {
    position: 'absolute' as const,
    left,
    top,
    transform: `translate(${translateX}, -50%)`,
    display: 'flex',
  };

  // ── Special: Divider ──
  if (layer.type === 'divider') {
    const divW = Math.round(width * (layer.dividerWidth ?? 0.15));
    const divH = layer.dividerThickness ?? 1;
    const style = layer.dividerStyle ?? 'solid';
    const color = layer.color;
    const containerStyle = {
      position: 'absolute' as const,
      left,
      top,
      display: 'flex' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      transform: 'translate(-50%, -50%)',
    };

    // Ornamental SVG dividers
    if (style === 'ornament_classic') {
      return (
        <div key={layer.id} style={containerStyle}>
          <svg width={divW} height={Math.max(divH * 20, 30)} viewBox="0 0 400 40" fill="none">
            <path d="M0 20 H150 M250 20 H400" stroke={color} strokeWidth="1" opacity="0.5" />
            <path d="M175 20 C175 8, 200 2, 200 14 C200 2, 225 8, 225 20 C225 32, 200 38, 200 26 C200 38, 175 32, 175 20Z" fill={color} opacity="0.6" />
            <circle cx="165" cy="20" r="2.5" fill={color} opacity="0.4" />
            <circle cx="235" cy="20" r="2.5" fill={color} opacity="0.4" />
            <path d="M155 20 Q160 12, 165 20 Q160 28, 155 20" fill={color} opacity="0.3" />
            <path d="M245 20 Q240 12, 235 20 Q240 28, 245 20" fill={color} opacity="0.3" />
          </svg>
        </div>
      );
    }
    if (style === 'ornament_scroll') {
      return (
        <div key={layer.id} style={containerStyle}>
          <svg width={divW} height={Math.max(divH * 20, 30)} viewBox="0 0 400 40" fill="none">
            <path d="M0 20 H160 M240 20 H400" stroke={color} strokeWidth="1" opacity="0.5" />
            <path d="M170 20 L185 10 L200 20 L215 10 L230 20" stroke={color} strokeWidth="1.5" fill="none" opacity="0.6" />
            <path d="M170 20 L185 30 L200 20 L215 30 L230 20" stroke={color} strokeWidth="1.5" fill="none" opacity="0.6" />
            <circle cx="200" cy="20" r="3" fill={color} opacity="0.5" />
          </svg>
        </div>
      );
    }
    if (style === 'ornament_floral') {
      return (
        <div key={layer.id} style={containerStyle}>
          <svg width={divW} height={Math.max(divH * 20, 36)} viewBox="0 0 400 36" fill="none">
            <path d="M0 18 H155 M245 18 H400" stroke={color} strokeWidth="1" opacity="0.4" />
            <path d="M200 4 C208 4, 214 10, 214 18 C214 26, 208 32, 200 32 C192 32, 186 26, 186 18 C186 10, 192 4, 200 4Z" stroke={color} strokeWidth="1" fill="none" opacity="0.5" />
            <path d="M200 8 C204 8, 208 12, 208 18 C208 24, 204 28, 200 28 C196 28, 192 24, 192 18 C192 12, 196 8, 200 8Z" fill={color} opacity="0.15" />
            <circle cx="200" cy="18" r="2.5" fill={color} opacity="0.5" />
            <path d="M168 18 C168 12, 176 8, 180 14 C176 8, 168 12, 168 18Z" fill={color} opacity="0.3" />
            <path d="M232 18 C232 12, 224 8, 220 14 C224 8, 232 12, 232 18Z" fill={color} opacity="0.3" />
            <path d="M168 18 C168 24, 176 28, 180 22 C176 28, 168 24, 168 18Z" fill={color} opacity="0.3" />
            <path d="M232 18 C232 24, 224 28, 220 22 C224 28, 232 24, 232 18Z" fill={color} opacity="0.3" />
          </svg>
        </div>
      );
    }

    // Line-based divider styles
    const lineStyle: React.CSSProperties = { width: divW, height: divH, opacity: 0.4 };
    if (style === 'dashed') {
      lineStyle.borderTop = `${divH}px dashed ${color}`;
      lineStyle.height = 0;
    } else if (style === 'dotted') {
      lineStyle.borderTop = `${divH}px dotted ${color}`;
      lineStyle.height = 0;
    } else if (style === 'double') {
      lineStyle.borderTop = `${Math.max(1, Math.floor(divH / 3))}px solid ${color}`;
      lineStyle.borderBottom = `${Math.max(1, Math.floor(divH / 3))}px solid ${color}`;
      lineStyle.height = divH;
    } else {
      // solid (default)
      lineStyle.backgroundColor = color;
    }

    return (
      <div key={layer.id} style={containerStyle}>
        <div style={lineStyle} />
      </div>
    );
  }

  // ── Special: QR Code ──
  if (layer.type === 'qr_code') {
    if (!qrDataUrl) return null;
    const qrSize = Math.round(width * layer.fontSize);
    return (
      <div key={layer.id} style={{
        position: 'absolute',
        left,
        top,
        display: 'flex',
        transform: 'translate(-50%, -50%)',
      }}>
        <img src={qrDataUrl} width={qrSize} height={qrSize} style={{ width: qrSize, height: qrSize }} />
      </div>
    );
  }

  // ── Special: Party Members (multi-line) ──
  if (layer.type === 'party_members') {
    if (layerCtx.partyMembers.length === 0) return null;
    return (
      <div key={layer.id} style={{ ...absStyle, flexDirection: 'column', alignItems: 'center', transform: 'translate(-50%, -50%)' }}>
        {layerCtx.partyMembers.map((name, i) => (
          <div key={i} style={{
            display: 'flex',
            fontSize,
            fontFamily: layer.fontFamily,
            fontWeight: layer.fontFamily === 'CormorantBold' ? 600 : 400,
            color: layer.color,
            letterSpacing: layer.letterSpacing,
            textTransform: layer.textTransform,
            marginTop: i > 0 ? 6 : 0,
          }}>
            {name}
          </div>
        ))}
      </div>
    );
  }

  // ── Special: Gifting ──
  if (layer.type === 'gifting') {
    if (!gifting?.visible || (!gifting.message && !gifting.paymentLink)) return null;
    const bodySize = Math.round(width * (layer.bodyFontSize ?? 0.015));
    const soft = layer.color;
    return (
      <div key={layer.id} style={{ ...absStyle, flexDirection: 'column', alignItems: 'center', textAlign: 'center', transform: 'translate(-50%, -50%)' }}>
        {/* Heading */}
        <div style={{
          display: 'flex',
          fontSize,
          fontFamily: layer.fontFamily,
          fontWeight: layer.fontFamily === 'CormorantBold' ? 600 : 400,
          letterSpacing: layer.letterSpacing,
          textTransform: layer.textTransform,
          color: layer.color,
          marginTop: 8,
        }}>
          {gifting.heading}
        </div>
        {/* Message lines.
            Spacing and wrap width are kept in step with the editor preview
            (app/admin/settings/InviteEditor.tsx). There, the block is absolutely
            positioned at left:50% and shrink-to-fits against the remaining half of
            the frame — so the message wraps at ~50% of the width. Satori has no
            such implicit limit, hence the explicit maxWidth here. Change both
            together or the preview and the generated invite drift apart. */}
        {gifting.message && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 4, maxWidth: Math.round(width * 0.5) }}>
            {gifting.message.split(/\r?\n/).filter(Boolean).map((line, i) => (
              <div key={i} style={{ display: 'flex', fontSize: bodySize, fontFamily: 'Cormorant', color: soft, lineHeight: 1.5, textAlign: 'center' }}>
                {line.trim()}
              </div>
            ))}
          </div>
        )}
        {/* Payment lines */}
        {gifting.paymentLink && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 4 }}>
            {gifting.paymentLink.split('\n').filter(Boolean).map((line, i) => (
              <div key={i} style={{ display: 'flex', fontSize: bodySize, fontFamily: 'Cormorant', color: layer.color, letterSpacing: '0.05em', textAlign: 'center' }}>
                {line.trim()}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ── Standard text layers ──
  const text = resolveLayerContent(layer, layerCtx);
  if (!text) return null;

  return (
    <div key={layer.id} style={{
      ...absStyle,
      fontSize,
      fontFamily: layer.fontFamily,
      fontWeight: layer.fontFamily === 'CormorantBold' ? 600 : 400,
      color: layer.color,
      letterSpacing: layer.letterSpacing,
      textTransform: layer.textTransform,
      textAlign: layer.textAlign,
    }}>
      {text}
    </div>
  );
}

/**
 * Get the effective layers for a page, falling back to defaults.
 */
export function getEffectiveLayers(page: 'p1' | 'p2', template: InviteTemplateConfig): TextLayer[] {
  if (page === 'p1') return template.p1Layers ?? DEFAULT_P1_LAYERS;
  return template.p2Layers ?? DEFAULT_P2_LAYERS;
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

// Pure logic lives in lib/guest-name.ts (unit-tested); re-exported here so the
// invite routes keep importing it from this module.
export { buildGuestNameString } from '@/lib/guest-name';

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
