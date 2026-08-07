import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

/**
 * Vendor RSVP and admin guest CRUD, end to end.
 *
 * Local stack only (see tests/e2e/README.md) — these create and delete records.
 */

const LOCAL_URL = 'http://127.0.0.1:54321';
const LOCAL_SERVICE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const db = createClient(LOCAL_URL, LOCAL_SERVICE_KEY, { auth: { persistSession: false } });

/* ── Vendor RSVP ─────────────────────────────────────────────── */

test('a vendor can submit their RSVP and it reaches the database', async ({ page }) => {
  const token = randomUUID();
  const { data: vendor, error } = await db
    .from('vendors')
    .insert({
      invite_token: token,
      company_name: `E2E Catering ${token.slice(0, 6)}`,
      contact_name: 'Sam Vendor',
      role: 'Caterer',
      rsvp_responded: false,
    })
    .select('id')
    .single();
  if (error) throw new Error(`vendor seed failed: ${error.message}`);

  try {
    await page.goto(`/vendor-rsvp/${token}`);
    await page.locator('#staffAttending').fill('4');
    await page.locator('#mealsNeeded').fill('3');
    await page.locator('#arrivalTime').fill('2:30 PM');
    await page.locator('button[type="submit"]').click();

    // Wait for the confirmation before reading the DB.
    await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();

    const { data } = await db
      .from('vendors')
      .select('staff_attending, meals_needed, arrival_time, rsvp_responded, rsvp_responded_at')
      .eq('id', vendor.id)
      .single();
    expect(data?.staff_attending).toBe(4);
    expect(data?.meals_needed).toBe(3);
    expect(data?.arrival_time).toBe('2:30 PM');
    expect(data?.rsvp_responded).toBe(true);
    expect(data?.rsvp_responded_at).toBeTruthy();
  } finally {
    await db.from('vendors').delete().eq('id', vendor.id);
  }
});

test('an unknown vendor token cannot submit anything', async ({ page }) => {
  const res = await page.goto(`/vendor-rsvp/${randomUUID()}`);
  expect(res?.status()).toBe(404);
});

/* ── Admin guest CRUD ────────────────────────────────────────── */

const ADMIN_EMAIL = `e2e-crud-${randomUUID().slice(0, 8)}@example.test`;
const ADMIN_PASSWORD = 'e2e-test-password-123';

test('admin can create, edit and delete a guest', async ({ page }) => {
  const { data: created, error } = await db.auth.admin.createUser({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    email_confirm: true,
  });
  if (error) throw new Error(`admin create failed: ${error.message}`);

  const surname = `CrudGuest${randomUUID().slice(0, 6)}`;
  let guestId: string | undefined;

  try {
    await page.goto('/login');
    await page.locator('input[type="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    // ── Create ──
    await page.goto('/admin/guests');
    await page.getByRole('button', { name: /add guest/i }).first().click();
    await page.locator('input[name="firstName"]').fill('Crud');
    await page.locator('input[name="lastName"]').fill(surname);
    await page.locator('input[name="partySize"]').fill('2');
    // Exact match: the page also has a "+ Add Guest" trigger button.
    await page.getByRole('button', { name: 'Add Guest', exact: true }).click();

    await expect(page.getByText(surname).first()).toBeVisible();

    const { data: after } = await db
      .from('guests').select('id, party_size, invite_token').eq('last_name', surname).single();
    guestId = after?.id;
    expect(after?.party_size).toBe(2);
    // Every guest must get a unique invite token — that's their only credential.
    expect(after?.invite_token).toBeTruthy();

    // ── Edit ──
    await page.getByRole('row', { name: new RegExp(surname) })
      .getByRole('button', { name: /^edit$/i }).click();
    // Scope to the modal — the page behind it has number inputs too.
    const partySize = page.locator('[class*="modal"] input[type="number"]').first();
    await partySize.fill('4');
    await page.getByRole('button', { name: /save/i }).click();

    await expect
      .poll(async () => (await db.from('guests').select('party_size').eq('id', guestId!).single()).data?.party_size)
      .toBe(4);

    // ── Delete ──
    await page.getByRole('row', { name: new RegExp(surname) })
      .getByRole('button', { name: /delete/i }).click();
    await page.getByRole('button', { name: /^yes$/i }).click();

    await expect
      .poll(async () => (await db.from('guests').select('id').eq('id', guestId!)).data?.length)
      .toBe(0);
    guestId = undefined;
  } finally {
    if (guestId) await db.from('guests').delete().eq('id', guestId);
    await db.from('guests').delete().eq('last_name', surname);
    if (created?.user) await db.auth.admin.deleteUser(created.user.id);
  }
});
