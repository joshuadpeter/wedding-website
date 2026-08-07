import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Unit/integration tests. The `@/*` alias mirrors tsconfig.json so tests import
// modules the same way the app does. Node environment — these tests cover pure
// logic and server-side helpers, no DOM needed.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // tests/e2e belongs to Playwright — its specs import @playwright/test and
    // would fail under Vitest. Keep the two runners from colliding.
    exclude: ['tests/e2e/**', 'node_modules/**'],
    globals: false,
  },
});
