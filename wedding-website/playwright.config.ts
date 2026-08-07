import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests (Tier 2c).
 *
 * Specs live in tests/e2e and are run by Playwright only — Vitest excludes that
 * folder (see vitest.config.ts), so the two runners never try to execute each
 * other's files.
 *
 * By default this boots the app itself (`npm run dev`) and tests against it.
 * Point at an already-running site instead with:
 *   TEST_BASE_URL=https://your-site.vercel.app npm run test:e2e
 *
 * Tests that WRITE to the database are gated separately — see tests/e2e/README.md.
 */
const baseURL = process.env.TEST_BASE_URL?.replace(/\/$/, '') || 'http://localhost:3000';
const usingExternalServer = !!process.env.TEST_BASE_URL;

/**
 * `npm run test:e2e:local` sets E2E_LOCAL_DB=1 and points the dev server at the
 * local Supabase stack (`npm run db:start`).
 *
 * This matters for safety: Next auto-loads `.env.local`, which holds the
 * PRODUCTION credentials. Passing these through `webServer.env` overrides that
 * — real environment variables beat .env files in Next — so tests that write
 * can never touch real guest data. Specs under tests/e2e/flows/ only run in
 * this mode for exactly that reason.
 *
 * These keys are the Supabase CLI's fixed local defaults: identical on every
 * machine, not secrets.
 */
export const useLocalDb = process.env.E2E_LOCAL_DB === '1';

const LOCAL_SUPABASE_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  NEXT_PUBLIC_SUPABASE_ANON_KEY:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0',
  SUPABASE_SERVICE_ROLE_KEY:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU',
  NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
};

export default defineConfig({
  testDir: './tests/e2e',
  // Write-flow specs need the disposable local database; skip them otherwise
  // so a plain `npm run test:e2e` can never mutate a real environment.
  testIgnore: useLocalDb ? [] : ['**/flows/**'],
  // The app talks to a real Supabase; serialising keeps runs predictable.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : [['list']],
  timeout: 30_000,
  expect: { timeout: 10_000 },

  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],

  // Only start a server when we're not pointed at an external one. Next's dev
  // server compiles routes on first hit, hence the generous timeout.
  ...(usingExternalServer
    ? {}
    : {
        webServer: {
          command: 'npm run dev',
          url: 'http://localhost:3000/login',
          // Never reuse a server in local-DB mode — an already-running dev
          // server is almost certainly pointed at production.
          reuseExistingServer: !process.env.CI && !useLocalDb,
          timeout: 120_000,
          stdout: 'ignore',
          stderr: 'pipe',
          ...(useLocalDb ? { env: LOCAL_SUPABASE_ENV } : {}),
        },
      }),
});
