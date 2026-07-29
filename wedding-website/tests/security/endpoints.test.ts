import { describe, it, expect } from 'vitest';

// Tier 2b — regression guard for the Phase 7.5 hardening. These hit a RUNNING
// site, so they're gated on env vars and skip cleanly otherwise:
//   TEST_BASE_URL                         e.g. http://localhost:3000 (run `npm run start` first)
//   NEXT_PUBLIC_SUPABASE_URL + _ANON_KEY  to probe RLS as an anonymous client
//
// Gating is done at runtime via ctx.skip() (not describe.skipIf, which is
// evaluated too early). NOTE: the app-URL var is TEST_BASE_URL, not BASE_URL —
// Vite reserves `BASE_URL` (import.meta.env.BASE_URL) and statically rewrites
// `process.env.BASE_URL` to "/", so a var named BASE_URL never reaches the test.
const baseUrl = () => process.env.TEST_BASE_URL?.replace(/\/$/, '');

describe('admin-only API routes reject anonymous callers', () => {
  it('GET /api/vendor-runsheet → 401', async (ctx) => {
    const base = baseUrl();
    if (!base) return ctx.skip();
    const res = await fetch(`${base}/api/vendor-runsheet`);
    expect(res.status).toBe(401);
  });

  it('GET /api/invite/test → 401', async (ctx) => {
    const base = baseUrl();
    if (!base) return ctx.skip();
    const res = await fetch(`${base}/api/invite/test?page=p1`);
    expect(res.status).toBe(401);
  });
});

describe('security headers are present on the public site', () => {
  it('sends CSP, X-Frame-Options, nosniff, HSTS, Referrer-Policy', async (ctx) => {
    const base = baseUrl();
    if (!base) return ctx.skip();
    const res = await fetch(`${base}/`);
    expect(res.headers.get('content-security-policy')).toBeTruthy();
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('strict-transport-security')).toBeTruthy();
    expect(res.headers.get('referrer-policy')).toBeTruthy();
  });
});

describe('anonymous REST cannot read the vendors table', () => {
  it('returns no vendor rows to the anon role', async (ctx) => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) return ctx.skip();
    const res = await fetch(`${url}/rest/v1/vendors?select=id`, {
      headers: { apikey: anon, Authorization: `Bearer ${anon}` },
    });
    if (res.ok) {
      // 200 with an empty array is acceptable (RLS filters every row)
      const body = await res.json();
      expect(Array.isArray(body) ? body : ['leak']).toEqual([]);
    } else {
      // permission denied / not authorized is also acceptable
      expect(res.status).toBeGreaterThanOrEqual(400);
    }
  });
});
