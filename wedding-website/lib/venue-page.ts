import { safeHttpsUrl } from '@/lib/safe-url';

/**
 * Settings for the venue QR page (`/seating`), stored as JSON in the
 * `wedding_info` row with section `venue_page` (key/value — no migration).
 */
export interface VenuePageSettings {
  /** Room layout picture shown on the "Seating chart" tab. */
  layoutUrl: string;
  /** Shared album / upload link shown on the "Photos" tab. */
  photosUrl: string;
  /** Short line above the photos button. */
  photosMessage: string;
}

export const VENUE_PAGE_SECTION = 'venue_page';

/** Tabs on the venue page, in display order. Lives here (not in the client
 *  component) so the server page can validate `?tab=` against it. */
export type VenueTab = 'seating' | 'chart' | 'gifting' | 'photos';
export const VENUE_TABS: VenueTab[] = ['seating', 'chart', 'gifting', 'photos'];
export const DEFAULT_PHOTOS_MESSAGE = 'Help us see the day through your eyes — add your photos to our album.';

export const EMPTY_VENUE_PAGE: VenuePageSettings = { layoutUrl: '', photosUrl: '', photosMessage: '' };

/**
 * The layout picture must come from our own Supabase photo storage (where the
 * admin upload puts it). Checked by prefix so it also holds for the local
 * stack's http:// URL in development.
 */
export function ownStorageUrl(url: string | null | undefined): string {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  if (!url || !base) return '';
  return url.startsWith(`${base}/storage/v1/object/public/`) ? url : '';
}

/** Parses the stored JSON; anything malformed or from an unexpected origin is dropped. */
export function parseVenuePage(content: string | null | undefined): VenuePageSettings {
  try {
    const v = JSON.parse(content || '{}');
    return {
      layoutUrl: ownStorageUrl(typeof v.layoutUrl === 'string' ? v.layoutUrl : ''),
      photosUrl: safeHttpsUrl(typeof v.photosUrl === 'string' ? v.photosUrl : ''),
      photosMessage: typeof v.photosMessage === 'string' ? v.photosMessage.slice(0, 300) : '',
    };
  } catch {
    return { ...EMPTY_VENUE_PAGE };
  }
}
