/**
 * Builds Google Fonts stylesheet URLs for the admin-selectable fonts.
 *
 * Why this exists: these families used to be pulled in with `@import url(...)`
 * at the top of three CSS modules. An `@import` is **render-blocking and
 * serial** — the browser fetches the CSS, only then discovers the import, then
 * fetches the fonts. Worse, the vendor RSVP page loaded *every* pickable family
 * (11 of them) just so the admin's chosen one would be available.
 *
 * Instead we emit a `<link rel="stylesheet">` (React 19 hoists it into <head>,
 * and it loads in parallel) containing **only the families actually needed**:
 * one or two on the guest/vendor-facing page, the full set on the admin
 * settings page where the pickers live.
 *
 * Pure functions — no DB or framework deps — so they can be unit-tested.
 */

/** Family name → Google Fonts `family=` spec (with the weights we use). */
const GOOGLE_FAMILIES: Record<string, string> = {
  'Cormorant Garamond': 'Cormorant+Garamond:wght@400;500;600;700',
  'Playfair Display': 'Playfair+Display:wght@400;500;600;700',
  'Great Vibes': 'Great+Vibes',
  'Lora': 'Lora:wght@400;500;600;700',
  'Montserrat': 'Montserrat:wght@400;500;600;700',
  'Raleway': 'Raleway:wght@400;500;600;700',
  'Lato': 'Lato:wght@400;700',
  'Merriweather': 'Merriweather:wght@400;700',
  'Dancing Script': 'Dancing+Script:wght@400;700',
  'Josefin Sans': 'Josefin+Sans:wght@400;600;700',
  'Libre Baskerville': 'Libre+Baskerville:wght@400;700',
  'Inter': 'Inter:wght@400;500;600;700',
};

/**
 * Every family the admin can choose (vendor form + invite editor pickers).
 * Used on the settings page so all preview options render correctly.
 */
export const ADMIN_PICKER_FONTS = Object.keys(GOOGLE_FAMILIES);

/**
 * Stylesheet URL for the given families, or null when none need downloading.
 *
 * Unknown names and system stacks (Georgia, system-ui, …) are skipped — they
 * need no network request. Duplicates are collapsed and order is stabilised so
 * the URL is cache-friendly.
 */
export function googleFontsUrl(families: (string | null | undefined)[]): string | null {
  const specs = Array.from(
    new Set(
      families
        .map(f => (f ? GOOGLE_FAMILIES[f.trim()] : undefined))
        .filter((s): s is string => !!s),
    ),
  ).sort();

  if (specs.length === 0) return null;
  return `https://fonts.googleapis.com/css2?${specs.map(s => `family=${s}`).join('&')}&display=swap`;
}
