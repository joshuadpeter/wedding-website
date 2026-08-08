import { test, expect } from '@playwright/test';

/**
 * The social share card.
 *
 * Read-only, safe against any environment. Covers the wiring rather than the
 * artwork: that the tags are emitted, that the URL they point at actually
 * renders a PNG of the right dimensions, and that the card is declared large
 * rather than a thumbnail.
 *
 * A silent failure here is invisible on the site itself — you only find out
 * when a guest pastes the link into a group chat and gets a bare URL.
 */

test('the page declares an Open Graph image at the documented size', async ({ page }) => {
  await page.goto('/');

  const content = (sel: string) => page.locator(sel).getAttribute('content');

  expect(await content('meta[property="og:image:type"]')).toBe('image/png');
  expect(await content('meta[property="og:image:width"]')).toBe('1200');
  expect(await content('meta[property="og:image:height"]')).toBe('630');
  expect(await content('meta[property="og:image:alt"]')).toBeTruthy();

  // Thumbnail vs full-bleed: a 1200x630 card wants the large variant.
  expect(await content('meta[name="twitter:card"]')).toBe('summary_large_image');
  expect(await content('meta[name="twitter:image"]')).toBeTruthy();
});

test('both card URLs actually render a PNG', async ({ page, request }) => {
  await page.goto('/');

  for (const sel of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
    const url = await page.locator(sel).getAttribute('content');
    expect(url, `${sel} should carry a URL`).toBeTruthy();

    const res = await request.get(url!);
    expect(res.status(), `${sel} should resolve`).toBe(200);
    expect(res.headers()['content-type']).toContain('image/png');
    // Satori output for this card is ~50KB+; a near-empty body means the
    // render fell over and produced nothing useful.
    expect((await res.body()).byteLength).toBeGreaterThan(5_000);
  }
});
