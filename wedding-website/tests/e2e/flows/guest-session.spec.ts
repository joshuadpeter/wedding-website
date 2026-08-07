import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

/**
 * Guest recognition via cookie, and the RSVP-first nudge.
 *
 * The point of the cookie: a guest's address bar must never hold a working
 * credential, because "share the website link with Aunt May" would otherwise
 * hand over the full event details.
 *
 * Writes to the DB — local stack only (see tests/e2e/README.md).
 */

const LOCAL_URL = 'http://127.0.0.1:54321';
const LOCAL_SERVICE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const db = createClient(LOCAL_URL, LOCAL_SERVICE_KEY, { auth: { persistSession: false } });

async function seedGuest(status: 'pending' | 'attending' | 'declined') {
  const token = randomUUID();
  const { data, error } = await db
    .from('guests')
    .insert({
      invite_token: token,
      first_name: 'Session',
      last_name: `Guest-${token.slice(0, 8)}`,
      party_size: 1,
      ceremony_invited: true,
      rsvp_status: status,
      attending_count: status === 'attending' ? 1 : 0,
      is_active: true,
    })
    .select('id')
    .single();
  if (error) throw new Error(`seed failed: ${error.message}`);
  return { token, id: data.id as string };
}

const cleanup = async (id: string) => { await db.from('guests').delete().eq('id', id); };

test('the invite token is stripped from the URL and moved into an httpOnly cookie', async ({ page, context }) => {
  const { token, id } = await seedGuest('attending');
  try {
    await page.goto(`/?t=${token}`);

    // The address bar must no longer carry the token — that's the whole point.
    await expect(page).toHaveURL(/\/$/);
    expect(page.url()).not.toContain(token);

    // …but the guest is still recognised, via a cookie JS can't read.
    await expect(page.locator('#event-details')).toHaveCount(1);
    const cookie = (await context.cookies()).find(c => c.name === 'wedding_guest');
    expect(cookie?.value).toBe(token);
    expect(cookie?.httpOnly).toBe(true);
  } finally {
    await cleanup(id);
  }
});

test('a shared URL leaks nothing to someone without the cookie', async ({ page, browser }) => {
  const { token, id } = await seedGuest('attending');
  try {
    await page.goto(`/?t=${token}`);
    const sharedUrl = page.url(); // what the guest would actually copy

    // A different visitor opening that copied URL gets the public site only.
    const stranger = await browser.newContext();
    const strangerPage = await stranger.newPage();
    await strangerPage.goto(sharedUrl);
    await expect(strangerPage.locator('#event-details')).toHaveCount(0);
    await expect(strangerPage.locator('#schedule')).toHaveCount(0);
    await expect(strangerPage.locator('#hero')).toHaveCount(1);
    await stranger.close();
  } finally {
    await cleanup(id);
  }
});

test('recognition survives later visits without any token in the URL', async ({ page }) => {
  const { token, id } = await seedGuest('attending');
  try {
    await page.goto(`/?t=${token}`);
    await page.goto('/'); // a plain revisit, e.g. from a bookmark
    await expect(page.locator('#event-details')).toHaveCount(1);
  } finally {
    await cleanup(id);
  }
});

test('a guest who has not replied is sent to their RSVP form first', async ({ page }) => {
  const { token, id } = await seedGuest('pending');
  try {
    await page.goto(`/?t=${token}`);
    await expect(page).toHaveURL(new RegExp(`/rsvp/${token}$`));
    await expect(page.locator('#attending-yes')).toHaveCount(1);
  } finally {
    await cleanup(id);
  }
});

test('visiting the RSVP link also remembers the guest for later', async ({ page, context }) => {
  const { token, id } = await seedGuest('attending');
  try {
    // The QR code points straight at /rsvp/<token>, skipping `?t=` entirely.
    await page.goto(`/rsvp/${token}`);
    const cookie = (await context.cookies()).find(c => c.name === 'wedding_guest');
    expect(cookie?.value).toBe(token);

    // So "View Website" (a plain /) still recognises them.
    await page.goto('/');
    await expect(page.locator('#event-details')).toHaveCount(1);
  } finally {
    await cleanup(id);
  }
});

test('an unknown token recognises nobody', async ({ page }) => {
  await page.goto(`/?t=${randomUUID()}`);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#event-details')).toHaveCount(0);
  await expect(page.locator('#hero')).toHaveCount(1);
});
