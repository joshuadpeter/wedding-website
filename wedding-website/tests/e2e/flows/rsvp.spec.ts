import { test, expect, devices } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

/**
 * Guest RSVP flows — these WRITE to the database.
 *
 * They only run under `npm run test:e2e:local`, which points the app at the
 * disposable local Supabase stack (see playwright.config.ts). Playwright's
 * testIgnore keeps this folder out of a plain `npm run test:e2e`, so these can
 * never touch real guest data.
 *
 * Each test seeds the guest it needs and removes it afterwards, so the suite is
 * order-independent and leaves no residue.
 *
 * Selectors use the stable element ids (label[for="attending-yes"] etc.) rather
 * than visible text, because the radio <input>s are display:none — the <label>
 * is the clickable control — and the label copy is admin-configurable.
 */

const LOCAL_URL = 'http://127.0.0.1:54321';
const LOCAL_SERVICE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const db = createClient(LOCAL_URL, LOCAL_SERVICE_KEY, {
  auth: { persistSession: false },
});

type SeedOpts = {
  partySize?: number;
  ceremonyInvited?: boolean;
  members?: string[];
  expiresAt?: string | null;
};

async function seedGuest(opts: SeedOpts = {}) {
  const token = randomUUID();
  const { data: guest, error } = await db
    .from('guests')
    .insert({
      invite_token: token,
      first_name: 'E2E',
      last_name: `Guest-${token.slice(0, 8)}`,
      party_size: opts.partySize ?? 1,
      ceremony_invited: opts.ceremonyInvited ?? true,
      rsvp_status: 'pending',
      is_active: true,
      token_expires_at: opts.expiresAt ?? null,
    })
    .select('id')
    .single();
  if (error) throw new Error(`seed failed: ${error.message}`);

  for (const [i, name] of (opts.members ?? []).entries()) {
    await db.from('guest_members').insert({
      guest_id: guest.id,
      first_name: name,
      sort_order: i,
      is_active: true,
    });
  }
  return { token, id: guest.id as string };
}

const cleanup = async (id: string) => { await db.from('guests').delete().eq('id', id); };

test('a solo guest can accept, and it persists', async ({ page }) => {
  const { token, id } = await seedGuest();
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-yes"]').click();
    await page.locator('button[type="submit"]').click();

    await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();

    const { data } = await db
      .from('guests')
      .select('rsvp_status, attending_count, rsvp_responded_at')
      .eq('id', id)
      .single();
    expect(data?.rsvp_status).toBe('attending');
    expect(data?.attending_count).toBe(1);
    expect(data?.rsvp_responded_at).toBeTruthy();
  } finally {
    await cleanup(id);
  }
});

/**
 * Party headcount.
 *
 * Until Aug 2026 these members were checkboxes that defaulted to unticked, and
 * nothing stopped a submit with none ticked — a party of four that missed the
 * section was silently stored as one. Every test in this file was a solo guest,
 * which is exactly why that survived. These cover the guard.
 */
test('submitting is blocked while any party member is unanswered', async ({ page }) => {
  const { token, id } = await seedGuest({ partySize: 3, members: ['Ada', 'Grace'] });
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-yes"]').click();

    // Answer for one of the two, then try to submit.
    await page.locator('label[for="member-0-yes"]').click();
    await page.locator('button[type="submit"]').click();

    await expect(page.getByText(/please choose yes or no/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: /thank you/i })).toBeHidden();

    // Nothing reached the database.
    const { data } = await db.from('guests').select('rsvp_status').eq('id', id).single();
    expect(data?.rsvp_status).toBe('pending');
  } finally {
    await cleanup(id);
  }
});

test('answering Yes for the party records the full headcount', async ({ page }) => {
  const { token, id } = await seedGuest({ partySize: 3, members: ['Ada', 'Grace'] });
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-yes"]').click();
    await page.locator('label[for="member-0-yes"]').click();
    await page.locator('label[for="member-1-yes"]').click();

    // The running total reflects the answers before submitting.
    await expect(page.getByText(/3 of 3 attending/i)).toBeVisible();
    await page.locator('button[type="submit"]').click();

    await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();
    const { data } = await db
      .from('guests').select('attending_count').eq('id', id).single();
    expect(data?.attending_count).toBe(3);
  } finally {
    await cleanup(id);
  }
});

test('answering No for everyone records a party of one, without a second prompt', async ({ page }) => {
  // Each person is answered for explicitly, so all-No is already a deliberate
  // statement. The extra "is it just you?" confirmation that used to sit here
  // was only needed back when the form defaulted every checkbox to unticked.
  const { token, id } = await seedGuest({ partySize: 3, members: ['Ada', 'Grace'] });
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-yes"]').click();
    await page.locator('label[for="member-0-no"]').click();
    await page.locator('label[for="member-1-no"]').click();
    await page.locator('button[type="submit"]').click();

    await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();
    await expect(page.getByText(/is it just you/i)).toBeHidden();

    const { data } = await db
      .from('guests').select('attending_count').eq('id', id).single();
    expect(data?.attending_count).toBe(1);
  } finally {
    await cleanup(id);
  }
});

test('a guest can name an extra guest they are bringing', async ({ page }) => {
  const { token, id } = await seedGuest({ partySize: 2 });   // one unnamed slot
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-yes"]').click();
    await page.locator('label[for="member-0-yes"]').click();

    // Saying Yes to a blank slot reveals the name fields, and a name is required.
    await page.locator('button[type="submit"]').click();
    await expect(page.getByText(/please enter a name/i)).toBeVisible();

    await page.getByPlaceholder('First name').fill('Hopper');
    await page.locator('button[type="submit"]').click();

    await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();
    const { data } = await db
      .from('guest_members').select('first_name, is_attending').eq('guest_id', id);
    expect(data).toEqual([{ first_name: 'Hopper', is_attending: true }]);
  } finally {
    await cleanup(id);
  }
});

test('a guest can correct a name they entered, but not one the couple entered', async ({ page }) => {
  // party of 3: one member the couple named, one blank slot for the guest.
  const { token, id } = await seedGuest({ partySize: 3, members: ['Ada'] });
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-yes"]').click();
    await page.locator('label[for="member-0-yes"]').click();
    await page.locator('label[for="member-1-yes"]').click();
    await page.getByPlaceholder('First name').fill('Grce');   // typo, on purpose
    await page.locator('button[type="submit"]').click();
    await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();

    // Come back to fix it.
    await page.goto(`/rsvp/${token}`);
    await page.getByRole('button', { name: /update rsvp|edit response/i }).first().click();

    // Their own entry is still editable; the couple's member is not.
    await expect(page.getByPlaceholder('First name')).toHaveValue('Grce');
    await expect(page.getByPlaceholder('First name')).toHaveCount(1);

    await page.getByPlaceholder('First name').fill('Grace');
    await page.locator('button[type="submit"]').click();
    await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();

    const { data } = await db
      .from('guest_members').select('first_name, added_by_guest').eq('guest_id', id)
      .order('added_by_guest');
    expect(data).toEqual([
      { first_name: 'Ada', added_by_guest: false },    // untouched
      { first_name: 'Grace', added_by_guest: true },   // corrected
    ]);
  } finally {
    await cleanup(id);
  }
});

test('every text field a guest can tap is at least 16px on a phone', async ({ browser }) => {
  // iOS Safari zooms the page in when a focused input's text is under 16px and
  // never zooms back out, leaving the guest scrolled sideways mid-form. Checked
  // in landscape too: it is wider than the mobile breakpoint, so a viewport-
  // keyed rule silently misses it.
  const { token, id } = await seedGuest({ partySize: 2 });
  try {
    for (const device of [devices['iPhone 13'], devices['iPhone 13 landscape']]) {
      const ctx = await browser.newContext(device);
      const p = await ctx.newPage();
      await p.goto(`/rsvp/${token}`);
      await p.locator('label[for="attending-yes"]').click();
      await p.locator('label[for="member-0-yes"]').click();   // reveals the name fields

      const sizes = await p.locator('input[type="text"], textarea').evaluateAll(els =>
        els.map(e => parseFloat(getComputedStyle(e).fontSize)),
      );
      expect(sizes.length).toBeGreaterThan(0);
      for (const size of sizes) expect(size).toBeGreaterThanOrEqual(16);

      await ctx.close();
    }
  } finally {
    await cleanup(id);
  }
});

test('the confirmation screen states the times, matching the choice just made', async ({ page }) => {
  // The thank-you screen is the last thing many guests read. It reads the live
  // form choice, not the guest row, which still holds the previous answer until
  // the server revalidates.
  const { token, id } = await seedGuest({ ceremonyInvited: true });
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-yes"]').click();
    await page.locator('label[for="ceremony-no"]').click();      // reception only
    await page.locator('button[type="submit"]').click();

    await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();
    await expect(page.getByText(/cocktail hour begins at/i)).toBeVisible();
    await expect(page.getByText(/ceremony begins at/i)).toBeHidden();
  } finally {
    await cleanup(id);
  }
});

test('a declined guest is not told when anything starts', async ({ page }) => {
  const { token, id } = await seedGuest({ ceremonyInvited: true });
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-no"]').click();
    await page.locator('button[type="submit"]').click();

    await expect(page.getByRole('heading', { name: /sorry|miss|regret/i }).first()).toBeVisible();
    await expect(page.getByText(/begins at/i)).toBeHidden();
  } finally {
    await cleanup(id);
  }
});

test('a reception-only guest is told when the cocktail hour starts, not just dinner', async ({ page }) => {
  // Giving only the reception time would have them arrive an hour after
  // everyone else, having missed the part they were invited from.
  const { token, id } = await seedGuest({ ceremonyInvited: false });
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-yes"]').click();
    await page.locator('button[type="submit"]').click();
    await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();

    await page.goto(`/rsvp/${token}`);
    await expect(page.getByText(/cocktail hour begins at/i)).toBeVisible();
    await expect(page.getByText(/reception begins at/i)).toBeVisible();
  } finally {
    await cleanup(id);
  }
});

test('choosing reception-only switches the confirmation to the cocktail hour', async ({ page }) => {
  // Invited to the ceremony but opted out: they are a reception guest for the
  // day regardless of what their invitation allowed.
  const { token, id } = await seedGuest({ ceremonyInvited: true });
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-yes"]').click();
    await page.locator('label[for="ceremony-no"]').click();
    await page.locator('button[type="submit"]').click();
    await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();

    await page.goto(`/rsvp/${token}`);
    await expect(page.getByText(/cocktail hour begins at/i)).toBeVisible();
    await expect(page.getByText(/reception begins at/i)).toBeVisible();
    await expect(page.getByText(/ceremony begins at/i)).toBeHidden();
  } finally {
    await cleanup(id);
  }
});

test('a ceremony guest still sees the ceremony time', async ({ page }) => {
  const { token, id } = await seedGuest({ ceremonyInvited: true });
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-yes"]').click();
    await page.locator('label[for="ceremony-yes"]').click();
    await page.locator('button[type="submit"]').click();
    await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();

    await page.goto(`/rsvp/${token}`);
    await expect(page.getByText(/ceremony begins at/i)).toBeVisible();
  } finally {
    await cleanup(id);
  }
});

test('a guest can decline, and no one is counted as attending', async ({ page }) => {
  const { token, id } = await seedGuest({ partySize: 2, members: ['Partner'] });
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-no"]').click();
    await page.locator('button[type="submit"]').click();

    await expect(page.getByRole('heading', { name: /miss you/i })).toBeVisible();

    const { data } = await db
      .from('guests')
      .select('rsvp_status, attending_count')
      .eq('id', id)
      .single();
    expect(data?.rsvp_status).toBe('declined');
    expect(data?.attending_count).toBe(0);

    // Declining must also mark the party members as not attending.
    const { data: members } = await db
      .from('guest_members')
      .select('is_attending')
      .eq('guest_id', id);
    expect(members?.every(m => m.is_attending === false)).toBe(true);
  } finally {
    await cleanup(id);
  }
});

test('a guest who has declined no longer sees event details on the website', async ({ page }) => {
  const { token, id } = await seedGuest();
  try {
    // While still attending, the tokened link unlocks the logistics.
    await db.from('guests').update({ rsvp_status: 'attending', attending_count: 1 }).eq('id', id);
    await page.goto(`/?t=${token}`);
    await expect(page.locator('#event-details')).toHaveCount(1);
    await expect(page.locator('#schedule')).toHaveCount(1);
    await expect(page.locator('#venue')).toHaveCount(1);

    // After declining, the same link still works but hides where/when to turn up.
    await db.from('guests').update({ rsvp_status: 'declined', attending_count: 0 }).eq('id', id);
    await page.goto(`/?t=${token}`);
    await expect(page.locator('#event-details')).toHaveCount(0);
    await expect(page.locator('#schedule')).toHaveCount(0);
    await expect(page.locator('#venue')).toHaveCount(0);
    // The public parts of the site remain available to them.
    await expect(page.locator('#hero')).toHaveCount(1);
  } finally {
    await cleanup(id);
  }
});

test('the ceremony question appears only for ceremony-invited guests', async ({ page }) => {
  const invited = await seedGuest({ ceremonyInvited: true });
  const receptionOnly = await seedGuest({ ceremonyInvited: false });
  try {
    await page.goto(`/rsvp/${invited.token}`);
    await page.locator('label[for="attending-yes"]').click();
    await expect(page.getByRole('heading', { name: /attending the ceremony/i })).toBeVisible();

    await page.goto(`/rsvp/${receptionOnly.token}`);
    await page.locator('label[for="attending-yes"]').click();
    await expect(page.getByRole('heading', { name: /attending the ceremony/i })).toHaveCount(0);
  } finally {
    await cleanup(invited.id);
    await cleanup(receptionOnly.id);
  }
});

test('choosing "reception only" is recorded', async ({ page }) => {
  const { token, id } = await seedGuest({ ceremonyInvited: true });
  try {
    await page.goto(`/rsvp/${token}`);
    await page.locator('label[for="attending-yes"]').click();
    await page.locator('label[for="ceremony-no"]').click();
    await page.locator('button[type="submit"]').click();
    await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();

    const { data } = await db
      .from('guests')
      .select('attending_ceremony')
      .eq('id', id)
      .single();
    expect(data?.attending_ceremony).toBe(false);
  } finally {
    await cleanup(id);
  }
});

const YESTERDAY = () => new Date(Date.now() - 86_400_000).toISOString();

test('an expired token shows "Deadline Passed" — accepting is closed, declining is not', async ({ page }) => {
  const { token, id } = await seedGuest({ expiresAt: YESTERDAY() });
  try {
    await page.goto(`/rsvp/${token}`);
    await expect(page.getByRole('heading', { name: /deadline passed/i })).toBeVisible();

    // No way to accept …
    await expect(page.locator('#attending-yes')).toHaveCount(0);
    // … but late regrets can still be sent, rather than being stuck at pending.
    await page.getByRole('button', { name: /decline/i }).click();
    await expect(page.getByRole('heading', { name: /miss you/i })).toBeVisible();

    const { data } = await db.from('guests').select('rsvp_status, attending_count').eq('id', id).single();
    expect(data?.rsvp_status).toBe('declined');
    expect(data?.attending_count).toBe(0);
  } finally {
    await cleanup(id);
  }
});

test('the expired screen links to the public site, without the invite token', async ({ page }) => {
  const { token, id } = await seedGuest({ expiresAt: YESTERDAY() });
  try {
    await page.goto(`/rsvp/${token}`);
    // A ?t= token would unlock the invite-only event/schedule/venue sections.
    await expect(page.getByRole('link', { name: /view website/i })).toHaveAttribute('href', '/');
  } finally {
    await cleanup(id);
  }
});

test('an expired token CAN still switch to declined once already responded', async ({ page }) => {
  const { token, id } = await seedGuest({ expiresAt: YESTERDAY() });
  await db.from('guests').update({ rsvp_status: 'attending', attending_count: 1 }).eq('id', id);
  try {
    await page.goto(`/rsvp/${token}`);
    await page.getByRole('button', { name: /update rsvp/i }).click();

    // Accepting is blocked — they can't re-confirm after the deadline …
    await expect(page.locator('#attending-yes')).toBeDisabled();
    // … but withdrawing is allowed, so late regrets are still captured.
    await page.locator('label[for="attending-no"]').click();
    await page.locator('button[type="submit"]').click();
    // Wait for the confirmation before reading the DB — otherwise the assertion
    // can outrun the server action.
    await expect(page.getByRole('heading', { name: /miss you/i })).toBeVisible();

    const { data } = await db.from('guests').select('rsvp_status').eq('id', id).single();
    expect(data?.rsvp_status).toBe('declined');
  } finally {
    await cleanup(id);
  }
});
