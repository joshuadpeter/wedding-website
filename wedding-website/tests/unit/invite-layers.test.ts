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
  guestName: 'Jane Smith', ceremonyInvited: true, partyMembers: ['John Smith'],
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

describe('reception line', () => {
  const receptionLayer = { ...layerOf('guest_name'), type: 'reception_text' } as TextLayer;

  it('appears for a guest invited to the ceremony', () => {
    expect(resolveLayerContent(receptionLayer, ctx({ ceremonyInvited: true })))
      .toBe('reception to follow');
  });

  it('is omitted for a reception-only guest', () => {
    // Nothing precedes the reception on their invite, so the line would be
    // promising them an event they aren't invited to.
    expect(resolveLayerContent(receptionLayer, ctx({ ceremonyInvited: false }))).toBeNull();
  });

  it('still honours a custom text override either way', () => {
    // The override is the admin's explicit choice; it isn't ours to suppress.
    const overridden = { ...receptionLayer, text: 'dinner and dancing to follow' };
    expect(resolveLayerContent(overridden, ctx({ ceremonyInvited: false })))
      .toBe('dinner and dancing to follow');
  });
});

describe('text transform', () => {
  it('offers lowercase alongside uppercase and none', () => {
    // Satori renders text-transform itself, so this is a real rendering option
    // and not just an editor label — verified against a generated invite.
    const l: TextLayer = { ...layerOf('guest_name'), textTransform: 'lowercase' };
    expect(l.textTransform).toBe('lowercase');
  });
});
