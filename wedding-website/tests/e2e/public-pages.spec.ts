import { test, expect } from '@playwright/test';

/**
 * Read-only checks on the public surface. These never write to the database,
 * so they're safe to run against any environment — including production.
 */

test('homepage renders the couple and the countdown', async ({ page }) => {
  await page.goto('/');
  // The hero shows the configured couple names either side of an ampersand.
  await expect(page.locator('h1').first()).toBeVisible();
  // Countdown is the most breakable piece of the landing page.
  await expect(page.getByLabel(/countdown/i)).toBeVisible();
});

test('event details are invite-only on the public homepage', async ({ page }) => {
  // Ceremony/cocktail/reception cards — and the Add to Calendar button with
  // them — render only for a visitor arriving with a valid ?t=<token>.
  // A plain visitor must not see them. (The signed-in-guest view is covered by
  // the token-gated suite; see tests/e2e/README.md.)
  await page.goto('/');
  await expect(page.getByRole('link', { name: /add to calendar/i })).toHaveCount(0);
});

test('login page renders its form', async ({ page }) => {
  await page.goto('/login');
  await expect(page.locator('input[type="email"]')).toBeVisible();
  await expect(page.locator('input[type="password"]')).toBeVisible();
});

test('an unknown RSVP token shows the not-found UI and is noindexed', async ({ page }) => {
  // Next returns 200 (not 404) here *by design*: the route is force-dynamic, so
  // the response is streamed and the status is already sent. notFound() injects
  // a noindex robots tag instead, which is what actually matters for SEO.
  // See node_modules/next/dist/docs/.../file-conventions/not-found.md.
  await page.goto('/rsvp/00000000-0000-0000-0000-000000000000');
  await expect(page.getByRole('heading', { name: /invitation not found/i })).toBeVisible();
  // .first() — streaming emits the tag into both <head> and <body>.
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
});

test('an unknown vendor token 404s', async ({ page }) => {
  // This route isn't streamed, so it can still send a real 404.
  const res = await page.goto('/vendor-rsvp/00000000-0000-0000-0000-000000000000');
  expect(res?.status()).toBe(404);
});

test('public seat finder renders and is noindex', async ({ page }) => {
  await page.goto('/seating');
  await expect(page.getByRole('heading', { name: /find your seat/i })).toBeVisible();
  // Guest names are public here by design, so it must never be indexed.
  const robots = page.locator('meta[name="robots"]');
  await expect(robots).toHaveAttribute('content', /noindex/);
});
