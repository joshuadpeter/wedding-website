import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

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

test('the ZIP holds one combined image per guest, split by tag', async ({ page }) => {
  // The whole point of the change: guests forward one image, not two. A
  // composite that silently fell back to a single page would still produce a
  // valid-looking PNG, so the width is asserted, not just the file count.
  await page.getByPlaceholder(/search by name or email/i).fill(RUN);
  await page.locator('thead input[type="checkbox"]').check();

  const download = await Promise.race([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /ZIP Selected/i }).click().then(() => page.waitForEvent('download')),
  ]);

  // Named for the tag it holds, not a single catch-all archive.
  expect(download.suggestedFilename()).toMatch(/^invites_TagA/);

  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(await readFile((await download.path())!));
  const names = Object.keys(zip.files);

  // Two fixtures carry TagA; one file each, not one per page.
  expect(names).toHaveLength(2);
  expect(names.every(n => !/_p[12]\.png$/.test(n))).toBe(true);

  // PNG dimensions live in the IHDR chunk at a fixed offset.
  const sizeOf = async (match: RegExp) => {
    const name = names.find(n => match.test(n));
    expect(name, `expected an entry matching ${match}`).toBeTruthy();
    const bytes = await zip.file(name!)!.async('nodebuffer');
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  };

  // Alpha is a digital invite (1080x1920 per page).
  expect(await sizeOf(/Alpha/)).toEqual({
    width: 1080 * 2 + Math.round(1080 * 0.02),
    height: 1920,
  });

  // Charlie is flagged printed_invite, so their pages render at 1500x2100 —
  // and are combined just the same. The print-ready PDF is the path that stays
  // as separate pages, not this one.
  expect(await sizeOf(/Charlie/)).toEqual({
    width: 1500 * 2 + Math.round(1500 * 0.02),
    height: 2100,
  });
});

test('the Invite Sent checkbox saves without opening the edit modal', async ({ page }) => {
  // The point of the column: marking ~100 invites sent, one click each, rather
  // than a modal round-trip per guest.
  await page.getByPlaceholder(/search by name or email/i).fill(`Alpha${RUN}`);
  const row = page.getByRole('row', { name: new RegExp(`Alpha${RUN}`) });
  const sent = row.getByRole('checkbox', { name: /invite sent/i });

  await expect(sent).not.toBeChecked();
  await sent.check();

  // It reached the database, not just the component.
  await expect.poll(async () => {
    const { data } = await db.from('guests').select('invite_sent_at')
      .eq('last_name', `Alpha${RUN}`).single();
    return data?.invite_sent_at !== null;
  }).toBe(true);

  // And it survives a reload.
  await page.reload();
  await page.getByPlaceholder(/search by name or email/i).fill(`Alpha${RUN}`);
  await expect(page.getByRole('row', { name: new RegExp(`Alpha${RUN}`) })
    .getByRole('checkbox', { name: /invite sent/i })).toBeChecked();

  // Unticking clears it again.
  await page.getByRole('row', { name: new RegExp(`Alpha${RUN}`) })
    .getByRole('checkbox', { name: /invite sent/i }).uncheck();
  await expect.poll(async () => {
    const { data } = await db.from('guests').select('invite_sent_at')
      .eq('last_name', `Alpha${RUN}`).single();
    return data?.invite_sent_at;
  }).toBeNull();
});

test('the stats bar separates invitations from people invited', async ({ page }) => {
  // Fixtures are party_size 1, so seed one larger party and check the two
  // numbers diverge — a single count cannot be both.
  const token = randomUUID();
  await db.from('guests').insert({
    invite_token: token, first_name: 'Big', last_name: `Party${RUN}`,
    party_size: 5, rsvp_status: 'pending', ceremony_invited: true, is_active: true,
  });
  try {
    await page.reload();
    const value = async (label: string) =>
      Number(await page.locator('div', { has: page.getByText(label, { exact: true }) })
        .last().locator('span').first().innerText());

    const parties = await value('Parties');
    const invited = await value('Invited');
    expect(invited).toBeGreaterThan(parties);
    // The seeded party alone contributes 5 heads against 1 invitation.
    expect(invited - parties).toBeGreaterThanOrEqual(4);
  } finally {
    await db.from('guests').delete().eq('last_name', `Party${RUN}`);
  }
});

test('the full export has a row per person, the guest export one per invitation', async ({ page }) => {
  const token = randomUUID();
  const { data: g } = await db.from('guests').insert({
    invite_token: token, first_name: 'Household', last_name: `Full${RUN}`,
    party_size: 3, rsvp_status: 'pending', ceremony_invited: true, is_active: true,
  }).select('id').single();
  await db.from('guest_members').insert({
    guest_id: g!.id, first_name: 'Partner', sort_order: 0, is_active: true,
  });

  try {
    await page.reload();
    await page.getByPlaceholder(/search by name or email/i).fill(`Full${RUN}`);

    const grab = async (name: RegExp) => {
      const dl = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name }).click(),
      ]);
      return readFile((await dl[0].path())!, 'utf8');
    };

    const perInvitation = await grab(/^Export CSV$/);
    const perPerson = await grab(/^Export Full List$/);

    const rowsFor = (csv: string) =>
      csv.split('\n').filter(l => l.includes(`Full${RUN}`) || l.includes('Partner')).length;

    // One invitation, but three people: primary + named member + unnamed slot.
    expect(rowsFor(perInvitation)).toBe(1);
    expect(rowsFor(perPerson)).toBe(3);

    expect(perPerson).toContain('Primary Guest');
    expect(perPerson).toContain('Unnamed slot');
    expect(perPerson).toMatch(/Partner[^\n]*Party member[^\n]*Household/);
  } finally {
    await db.from('guests').delete().eq('last_name', `Full${RUN}`);
  }
});

test('the chosen sort survives a reload, and a retired key does not', async ({ page }) => {
  await page.getByPlaceholder(/search by name or email/i).fill(RUN);
  await page.getByRole('button', { name: /^Name/ }).click();
  await page.getByRole('button', { name: /^Name/ }).click();   // descending
  expect(await visibleOrder(page)).toEqual(['Charlie', 'Bravo', 'Alpha']);

  await page.reload();
  await page.getByPlaceholder(/search by name or email/i).fill(RUN);
  await expect(page.locator('th[aria-sort="descending"]')).toHaveCount(1);
  expect(await visibleOrder(page)).toEqual(['Charlie', 'Bravo', 'Alpha']);

  // A key from an older build must not survive an upgrade — sorting by a column
  // that no longer exists would order by nothing at all.
  await page.evaluate(() =>
    localStorage.setItem('guestTableSort', JSON.stringify({ key: 'retired', direction: 'asc' })));
  await page.reload();
  await page.getByPlaceholder(/search by name or email/i).fill(RUN);
  await expect(page.locator('th[aria-sort="ascending"], th[aria-sort="descending"]')).toHaveCount(0);

  // Clearing the sort clears the stored value too.
  await page.getByRole('button', { name: /^Name/ }).click();
  await page.getByRole('button', { name: /^Name/ }).click();
  await page.getByRole('button', { name: /^Name/ }).click();
  expect(await page.evaluate(() => localStorage.getItem('guestTableSort'))).toBeNull();
});

test('the guest table opens in compact view by default', async ({ page }) => {
  await page.evaluate(() => localStorage.removeItem('guestTableView'));
  await page.reload();
  // Compact hides the two date columns; their absence is the observable signal.
  await expect(page.getByRole('button', { name: /RSVP'd At/ })).toHaveCount(0);

  // An explicit choice of the roomier view still wins.
  await page.evaluate(() => localStorage.setItem('guestTableView', 'expanded'));
  await page.reload();
  await expect(page.getByRole('button', { name: /RSVP'd At/ })).toHaveCount(1);
});
