# Wedding Website

A configurable wedding website — public site with a live countdown, guest RSVP with
QR-code invitations, vendor management, and an admin dashboard. Everything
guest-facing is driven by settings in the database, so the same codebase runs for any
couple without code changes.

**Stack:** Next.js 16 (App Router) · Supabase (Postgres + Auth + Storage) · Vercel · vanilla CSS.

## Quick start

```bash
cp .env.example .env.local   # fill in your Supabase keys + site URL
npm install
npm run dev                  # http://localhost:3000  (admin at /admin)
```

You also need a Supabase project with `supabase/schema.sql` and
`supabase/storage-setup.sql` applied, plus an admin auth user. Full walkthrough:
**[documentation/SETUP.md](../documentation/SETUP.md)**.

## Documentation

Full docs live in the [`documentation/`](../documentation/) folder:

- **[SETUP.md](../documentation/SETUP.md)** — provision and deploy from scratch.
- **[ARCHITECTURE.md](../documentation/ARCHITECTURE.md)** — stack, structure, data model, flows.
- **[CONFIGURATION.md](../documentation/CONFIGURATION.md)** — every setting and where to edit it.
- **[SECURITY.md](../documentation/SECURITY.md)** — auth, RLS, tokens, CSP, and the RLS audit query.
- **[REBRANDING.md](../documentation/REBRANDING.md)** — hand the site to a new couple; go-live checklist.

## Scripts

| Script | Does |
|:-------|:-----|
| `npm run dev` | Dev server (Turbopack). |
| `npm run build` | Production build + type-check. |
| `npm run start` | Serve a production build. |
| `npm run lint` | ESLint. |

## Database

SQL lives in `supabase/`: `schema.sql` (tables, RLS, indexes), `storage-setup.sql`
(photo bucket), and an optional `seed.sql` (generic starter content;
`ON CONFLICT DO NOTHING`, so it never overwrites existing settings).

> Targets **Next.js 16** — some conventions differ from earlier versions (middleware
> is `proxy.ts`). Bundled framework docs are under `node_modules/next/dist/docs/`.
