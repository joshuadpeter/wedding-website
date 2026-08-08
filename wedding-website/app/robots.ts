import type { MetadataRoute } from 'next';

/**
 * Crawling is allowed. Indexing is not.
 *
 * The site is invite-only, and the root layout sends `noindex, nofollow` on
 * every route so the couple's names and wedding date aren't findable by
 * searching either of them.
 *
 * The instinctive `Disallow: /` would *defeat* that. A disallowed page is never
 * fetched, so the crawler never sees the noindex tag — and Google will still
 * list a bare URL it learned about from an external link, with no way to be
 * told to drop it. Letting crawlers in to read the noindex is what actually
 * keeps the site out of the index.
 *
 * It also keeps link previews working: the Facebook/WhatsApp scrapers honour
 * robots.txt, so a blanket disallow would strip the title and description when
 * a guest shares the site in a group chat.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
  };
}
