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

export default defineConfig({
  testDir: './tests/e2e',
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
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
          stdout: 'ignore',
          stderr: 'pipe',
        },
      }),
});
