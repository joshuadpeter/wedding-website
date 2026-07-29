import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// DB-free: validates that every JSON blob shipped in seed.sql actually parses.
// A malformed seed would break a fresh deployment; this catches it in CI with no
// database required.
const seedPath = fileURLToPath(new URL('../../supabase/seed.sql', import.meta.url));
const sql = readFileSync(seedPath, 'utf8');

// Dollar-quoted values that look like JSON objects/arrays.
const blobs = (sql.match(/\$\$(\{[\s\S]*?\}|\[[\s\S]*?\])\$\$/g) || []).map(b => b.slice(2, -2));

describe('seed.sql JSON blobs', () => {
  it('contains the expected JSON sections', () => {
    // ceremony, cocktail, reception, schedule, rsvp_content, gifting, vendor_form
    expect(blobs.length).toBeGreaterThanOrEqual(7);
  });

  it('every JSON blob parses', () => {
    for (const blob of blobs) {
      expect(() => JSON.parse(blob), `blob starting: ${blob.slice(0, 60)}`).not.toThrow();
    }
  });

  it('uses idempotent ON CONFLICT so it never overwrites live data', () => {
    expect(sql).toMatch(/on conflict \(section\) do nothing/i);
  });
});
