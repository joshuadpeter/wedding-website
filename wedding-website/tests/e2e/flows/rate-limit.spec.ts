import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

/**
 * Rate limiting: anonymous callers are capped, signed-in admins are not.
 *
 * The admin exemption isn't a nicety — bulk invite export fetches TWO images
 * per guest from a single IP, so without it a 50-guest export would be cut off
 * partway through and produce corrupt files.
 *
 * Local stack only (see tests/e2e/README.md).
 */

const LOCAL_URL = 'http://127.0.0.1:54321';
const LOCAL_SERVICE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const db = createClient(LOCAL_URL, LOCAL_SERVICE_KEY, { auth: { persistSession: false } });

const ADMIN_EMAIL = `e2e-admin-${randomUUID().slice(0, 8)}@example.test`;
const ADMIN_PASSWORD = 'e2e-test-password-123';

test('an admin is exempt, so bulk invite export is not cut off', async ({ page }) => {
  // Create a confirmed admin directly — the app has no public signup.
  const { data: created, error } = await db.auth.admin.createUser({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    email_confirm: true,
  });
  if (error) throw new Error(`admin create failed: ${error.message}`);

  try {
    await page.goto('/login');
    await page.locator('input[type="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    // Well past the anonymous cap of 40. As an admin, none should be refused.
    // (404s are expected — the tokens are fake; we only care that it isn't 429.)
    const statuses = await page.evaluate(async () => {
      const out: number[] = [];
      for (let i = 0; i < 60; i++) {
        const res = await fetch(`/api/invite/bulk-probe-${i}/p1`);
        out.push(res.status);
      }
      return out;
    });

    expect(statuses.filter(s => s === 429)).toHaveLength(0);
  } finally {
    if (created?.user) await db.auth.admin.deleteUser(created.user.id);
  }
});

test('anonymous callers are still capped on the invite routes', async ({ request }) => {
  // Fresh context, no auth cookie — should hit the 40/min ceiling.
  const statuses: number[] = [];
  for (let i = 0; i < 50; i++) {
    const res = await request.get(`/api/invite/anon-probe-${i}/p1`);
    statuses.push(res.status());
  }
  expect(statuses.filter(s => s === 429).length).toBeGreaterThan(0);
});
