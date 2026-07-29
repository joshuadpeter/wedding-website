/**
 * Sanitizers for admin-configured URLs before they reach sensitive sinks
 * (iframe src, anchor href). Settings are admin-only input, but constraining
 * them here means a compromised admin session can't turn a setting into a
 * javascript: / data: payload for guests.
 */

/** Returns the URL only if it parses as https:, otherwise ''. */
export function safeHttpsUrl(url: string | undefined | null): string {
  if (!url) return '';
  try {
    return new URL(url).protocol === 'https:' ? url : '';
  } catch {
    return '';
  }
}

/** Returns the URL only if it is a Google Maps embed, otherwise ''. */
export function safeMapEmbedUrl(url: string | undefined | null): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    const allowedHosts = ['www.google.com', 'maps.google.com', 'google.com'];
    if (parsed.protocol === 'https:' && allowedHosts.includes(parsed.hostname)) {
      return url;
    }
    return '';
  } catch {
    return '';
  }
}
