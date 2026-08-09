import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

/**
 * The guest-list filter and sort controls.
 *
 * Unit tests cover the matching and ordering rules; this covers the *wiring* —
 * that each control is bound to what it claims to be. A mis-bound select
 * (ceremony driving the printed filter, say) or a header wired to the wrong
 * sort key would satisfy every other test in the suite.
 *
 * Local stack only (see tests/e2e/README.md).
 */

const LOCAL_URL = 'http://127.0.0.1:54321';
const LOCAL_SERVICE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const db = createClient(LOCAL_URL, LOCAL_SERVICE_KEY, { auth: { persistSession: false } });

const RUN = randomUUID().slice(0, 6);
const ADMIN_EMAIL = `e2e-filters-${RUN}@example.test`;
const ADMIN_PASSWORD = 'e2e-test-password-123';

// Each guest differs in exactly one dimension, so a mis-bound control shows up.
const FIXTURES = [
  { last: `Alpha${RUN}`, status: 'attending', ceremony: true,  printed: false, tag: `TagA${RUN}` },
  { last: `Bravo${RUN}`, status: 'declined',  ceremony: false, printed: true,  tag: `TagB${RUN}` },
  { last: `Charlie${RUN}`, status: 'pending', ceremony: true,  printed: true,  tag: `TagA${RUN}` },
];

let adminUserId: string | undefined;

test.beforeAll(async () => {
  const { data, error } = await db.auth.admin.createUser({
    email: ADMIN_EMAIL, password: ADMIN_PASSWORD, email_confirm: true,
  });
  if (error) throw new Error(`admin create failed: ${error.message}`);
  adminUserId = data.user?.id;

  for (const f of FIXTURES) {
    await db.from('guests').insert({
      invite_token: randomUUID(),
      first_name: 'Filter', last_name: f.last,
      email: `${f.last.toLowerCase()}@filtertest.example`,
      party_size: 1, rsvp_status: f.status,
      ceremony_invited: f.ceremony, printed_invite: f.printed,
      tag: f.tag, is_active: true,
    });
  }
});

test.afterAll(async () => {
  for (const f of FIXTURES) await db.from('guests').delete().eq('last_name', f.last);
  if (adminUserId) await db.auth.admin.deleteUser(adminUserId);
});

test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.locator('input[type="email"]').fill(ADMIN_EMAIL);
  await page.locator('input[type="password"]').fill(ADMIN_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/admin/);
  await page.goto('/admin/guests');
});

/** Rows currently rendered for our fixtures. */
const visible = (page: import('@playwright/test').Page, last: string) =>
  page.getByRole('row', { name: new RegExp(last) });

test('search matches on name and on email', async ({ page }) => {
  const search = page.getByPlaceholder(/search by name or email/i);

  await search.fill(`Alpha${RUN}`);
  await expect(visible(page, `Alpha${RUN}`)).toHaveCount(1);
  await expect(visible(page, `Bravo${RUN}`)).toHaveCount(0);

  await search.fill(`bravo${RUN}@filtertest`);   // email, lower-case
  await expect(visible(page, `Bravo${RUN}`)).toHaveCount(1);
  await expect(visible(page, `Alpha${RUN}`)).toHaveCount(0);
});

test('the status select filters by RSVP status', async ({ page }) => {
  await page.getByPlaceholder(/search by name or email/i).fill(RUN);
  const selects = page.locator('select');

  await selects.nth(0).selectOption('declined');
  await expect(visible(page, `Bravo${RUN}`)).toHaveCount(1);
  await expect(visible(page, `Alpha${RUN}`)).toHaveCount(0);

  await selects.nth(0).selectOption('attending');
  await expect(visible(page, `Alpha${RUN}`)).toHaveCount(1);
  await expect(visible(page, `Bravo${RUN}`)).toHaveCount(0);
});

test('ceremony and printed selects filter independently of each other', async ({ page }) => {
  await page.getByPlaceholder(/search by name or email/i).fill(RUN);
  const selects = page.locator('select');

  // Ceremony = no → only Bravo (the sole non-ceremony guest).
  await selects.nth(1).selectOption('no');
  await expect(visible(page, `Bravo${RUN}`)).toHaveCount(1);
  await expect(visible(page, `Alpha${RUN}`)).toHaveCount(0);
  await selects.nth(1).selectOption('all');

  // Printed = no → only Alpha. If these two were cross-wired, this would
  // return Bravo instead.
  await selects.nth(2).selectOption('no');
  await expect(visible(page, `Alpha${RUN}`)).toHaveCount(1);
  await expect(visible(page, `Bravo${RUN}`)).toHaveCount(0);
});

test('select-all acts on the filtered rows only, not the whole list', async ({ page }) => {
  // The bug the old (dead) helper would have caused: selecting everything
  // regardless of the active filter — dangerous next to a bulk delete.
  await page.getByPlaceholder(/search by name or email/i).fill(`Alpha${RUN}`);
  await expect(visible(page, `Alpha${RUN}`)).toHaveCount(1);

  await page.locator('thead input[type="checkbox"]').check();
  await expect(page.getByText(/1 guest selected/i)).toBeVisible();
});

/** Fixture surnames in the order they appear on screen. */
async function visibleOrder(page: import('@playwright/test').Page) {
  const rows = await page.locator('tbody tr', { hasText: RUN }).allInnerTexts();
  return rows.map(t => {
    const m = t.match(/(Alpha|Bravo|Charlie)/);
    return m ? m[1] : '?';
  });
}

test('clicking a header sorts by that column, and cycles back off', async ({ page }) => {
  await page.getByPlaceholder(/search by name or email/i).fill(RUN);
  await expect(page.locator('tbody tr', { hasText: RUN })).toHaveCount(3);

  const original = await visibleOrder(page);

  const nameHeader = page.getByRole('button', { name: /^Name/ });
  await nameHeader.click();
  expect(await visibleOrder(page)).toEqual(['Alpha', 'Bravo', 'Charlie']);

  await nameHeader.click();
  expect(await visibleOrder(page)).toEqual(['Charlie', 'Bravo', 'Alpha']);

  // Third click clears the sort rather than cycling back to ascending.
  await nameHeader.click();
  expect(await visibleOrder(page)).toEqual(original);
});

test('the Tag header sorts by tag, not by some neighbouring column', async ({ page }) => {
  // Alpha and Charlie share TagA; Bravo is TagB. If this header were wired to
  // the wrong key the grouping would break, which no unit test would notice.
  await page.getByPlaceholder(/search by name or email/i).fill(RUN);
  await page.getByRole('button', { name: /^Tag/ }).click();

  expect(await visibleOrder(page)).toEqual(['Alpha', 'Charlie', 'Bravo']);
  await expect(page.locator('th[aria-sort="ascending"]')).toHaveCount(1);
});

test('a long tag stays on one line instead of ballooning the row', async ({ page }) => {
  // A pill with a 9999px radius turns into a multi-line blob when its text
  // wraps, and drags the row height with it. "Groom's Party" was enough.
  const longTag = `Bridesmaids and Groomsmen ${RUN}`;
  await db.from('guests').insert({
    invite_token: randomUUID(),
    first_name: 'Long', last_name: `Tagged${RUN}`,
    party_size: 1, rsvp_status: 'pending',
    ceremony_invited: true, printed_invite: false, tag: longTag, is_active: true,
  });
  try {
    await page.reload();
    await page.getByPlaceholder(/search by name or email/i).fill(`Tagged${RUN}`);

    const badge = page.locator('tbody tr td span', { hasText: 'Bridesmaids' }).first();
    await expect(badge).toBeVisible();

    // One line of this badge is ~16px; two would be nearer 30.
    const box = await badge.boundingBox();
    expect(box!.height).toBeLessThan(24);

    // Truncated rather than pushing the table sideways, with the full value
    // still reachable.
    await expect(badge).toHaveAttribute('title', longTag);
  } finally {
    await db.from('guests').delete().eq('last_name', `Tagged${RUN}`);
  }
});
