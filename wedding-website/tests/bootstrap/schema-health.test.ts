import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

// Runs supabase/verify.sql against a real database and asserts every check PASSes.
// This is the automated form of the manual health check.
//
// Requires TEST_DATABASE_URL (a direct Postgres connection string from your
// Supabase project's connection settings — use a DEDICATED test project, never
// the live wedding DB). Skips cleanly when the var is absent (checked at runtime,
// not via describe.skipIf, which evaluates too early to see per-run env).
const verifyPath = fileURLToPath(new URL('../../supabase/verify.sql', import.meta.url));
const verifySql = readFileSync(verifyPath, 'utf8');

describe('verify.sql schema health', () => {
  let client: Client | undefined;
  let rows: Array<Record<string, string>> = [];

  beforeAll(async () => {
    const dbUrl = process.env.TEST_DATABASE_URL;
    if (!dbUrl) return;
    client = new Client({ connectionString: dbUrl });
    await client.connect();
    const res = await client.query(verifySql);
    rows = res.rows as Array<Record<string, string>>;
  });

  afterAll(async () => {
    await client?.end();
  });

  it('returns all 19 checks', (ctx) => {
    if (!process.env.TEST_DATABASE_URL) return ctx.skip();
    expect(rows.length).toBe(19);
  });

  it('every check PASSes', (ctx) => {
    if (!process.env.TEST_DATABASE_URL) return ctx.skip();
    const failures = rows.filter(r => !String(r.Result).includes('PASS'));
    expect(
      failures,
      `Failing checks:\n${failures.map(f => `  #${f['#']} ${f.Check}`).join('\n')}`,
    ).toHaveLength(0);
  });
});
