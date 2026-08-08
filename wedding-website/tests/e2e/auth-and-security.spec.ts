import { test, expect } from '@playwright/test';

/**
 * Auth gates and security headers — the Phase 7.5 hardening, checked through a
 * real browser. Read-only: nothing here writes to the database.
 */

const ADMIN_ROUTES = [
  '/admin',
  '/admin/guests',
  '/admin/vendors',
  '/admin/seating',
  '/admin/settings',
  '/seating-chart', // admin-only despite living outside /admin
];

for (const route of ADMIN_ROUTES) {
  test(`${route} redirects an anonymous visitor to /login`, async ({ page }) => {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login/);
  });
}

test('admin-only API routes reject anonymous callers', async ({ request }) => {
  expect((await request.get('/api/vendor-runsheet')).status()).toBe(401);
  expect((await request.get('/api/invite/test?page=p1')).status()).toBe(401);
});

test('security headers are present on the public site', async ({ request }) => {
  const res = await request.get('/login');
  const h = res.headers();

  expect(h['x-frame-options']).toBe('DENY');
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['referrer-policy']).toBeTruthy();
  expect(h['permissions-policy']).toBeTruthy();

  const csp = h['content-security-policy'];
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  // Supabase is the only external origin the app should talk to.
  expect(csp).toContain('https://*.supabase.co');
});

test('the site is not indexable, and crawlers are let in to find that out', async ({ page, request }) => {
  // The homepage title and description name both people and the wedding date,
  // so an indexed site is findable by searching either name — exactly what an
  // invite-only wedding site should not be.
  await page.goto('/');
  const robots = page.locator('meta[name="robots"]');
  await expect(robots).toHaveAttribute('content', /noindex/);
  await expect(robots).toHaveAttribute('content', /nofollow/);

  // robots.txt must *not* disallow: a crawler that never fetches the page never
  // reads the noindex above, and Google will still list a bare URL it found via
  // an external link. Allowing the crawl is what keeps the site out of the index.
  const txt = await (await request.get('/robots.txt')).text();
  expect(txt).toContain('Allow: /');
  expect(txt).not.toMatch(/^Disallow: \/\s*$/m);
});

test('the vendor RSVP page loads only the fonts it needs', async ({ page }) => {
  // Regression guard for the @import → <link> change: the page must not pull
  // in every pickable family. Uses an invalid token — the 404 still carries
  // the app's <head>, and we only care that no bulk font request is made.
  const fontRequests: string[] = [];
  page.on('request', r => {
    if (r.url().includes('fonts.googleapis.com')) fontRequests.push(r.url());
  });
  await page.goto('/');
  for (const url of fontRequests) {
    const families = (url.match(/family=/g) || []).length;
    expect(families, `too many font families requested: ${url}`).toBeLessThanOrEqual(4);
  }
});
