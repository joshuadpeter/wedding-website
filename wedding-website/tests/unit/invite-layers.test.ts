import { describe, it, expect, vi } from 'vitest';

// utils.tsx pulls in the service-role client purely for its data-loading
// helpers; the layer renderer below is pure. Stub the server-only edges so the
// renderer can be exercised in a plain node test.
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase', () => ({ supabaseAdmin: {} }));

const { resolveLayerContent, DEFAULT_P2_LAYERS } = await import('@/app/api/invite/shared');
const { renderLayersJsx } = await import('@/app/api/invite/utils');
type TextLayer = import('@/app/api/invite/shared').TextLayer;
type LayerContext = import('@/app/api/invite/shared').LayerContext;

const ctx = (over: Partial<LayerContext> = {}): LayerContext => ({
  partner1Name: 'Alex', partner2Name: 'Sam',
  weddingDate: '2026-10-10', ceremonyTime: '4:00 PM',
  venueName: 'The Venue', venueAddress: '1 Road',
  guestName: 'Jane Smith', partyMembers: ['John Smith'],
  rsvpDeadline: '', giftingHeading: '', giftingMessage: '', giftingPaymentLink: '',
  ...over,
});

const layerOf = (type: string) =>
  DEFAULT_P2_LAYERS.find(l => l.type === type) as TextLayer;

describe('party heading', () => {
  it('defaults to an ampersand when there are party members', () => {
    expect(resolveLayerContent(layerOf('party_heading'), ctx())).toBe('&');
  });

  it('renders nothing for a solo guest', () => {
    expect(resolveLayerContent(layerOf('party_heading'), ctx({ partyMembers: [] }))).toBeNull();
  });

  it('honours a custom text override, template vars included', () => {
    const layer = { ...layerOf('party_heading'), text: 'and guests of {guest_name}' };
    expect(resolveLayerContent(layer, ctx())).toBe('and guests of Jane Smith');
  });
});

/**
 * The guest-name group (name + heading + member names) is rendered by hand
 * rather than through renderLayerJsx, so it once bypassed resolveLayerContent
 * entirely and printed a hardcoded "and party" — the admin's override silently
 * did nothing. These assert the group reads its text through the resolver.
 */
describe('renderLayersJsx — the guest-name group', () => {
  // Walks the returned element tree collecting rendered strings.
  const textsIn = (node: unknown): string[] => {
    if (typeof node === 'string') return [node];
    if (Array.isArray(node)) return node.flatMap(textsIn);
    if (node && typeof node === 'object' && 'props' in node) {
      return textsIn((node as { props: { children?: unknown } }).props.children);
    }
    return [];
  };

  const render = (layers: TextLayer[], c: LayerContext) =>
    textsIn(renderLayersJsx(layers, { layerCtx: c, width: 1080, height: 1920 }));

  const group = [layerOf('guest_name'), layerOf('party_heading'), layerOf('party_members')];

  it('prints the ampersand between the guest name and their party', () => {
    expect(render(group, ctx())).toEqual(['Jane Smith', '&', 'John Smith']);
  });

  it('uses an override on the heading instead of the default', () => {
    const layers = [group[0], { ...group[1], text: 'and guests' }, group[2]];
    expect(render(layers, ctx())).toEqual(['Jane Smith', 'and guests', 'John Smith']);
  });

  it('uses an override on the guest name too', () => {
    const layers = [{ ...group[0], text: 'The {guest_name} Family' }, group[1], group[2]];
    expect(render(layers, ctx())[0]).toBe('The Jane Smith Family');
  });

  it('drops the heading for a solo guest', () => {
    expect(render(group, ctx({ partyMembers: [] }))).toEqual(['Jane Smith']);
  });
});
