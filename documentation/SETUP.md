# Setup & Deployment Guide

This walks through standing up a brand-new deployment from scratch. Budget ~30–45
minutes. You need a [Supabase](https://supabase.com) account and a
[Vercel](https://vercel.com) account (both have free tiers).

All commands run from the `wedding-website/` directory unless noted.

---

## 1. Create a Supabase project

1. In the Supabase dashboard, create a new project. Choose a region close to your guests.
2. Once it finishes provisioning, open **Project Settings → API** and note:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` (secret — never expose to the browser)

## 2. Initialize the database

In the Supabase dashboard, open the **SQL Editor** and run these files from `supabase/`, in order:

1. **`schema.sql`** — creates all tables (`guests`, `guest_members`, `vendors`, `admin_users`, `wedding_info`, `access_logs`), Row Level Security policies, grants, constraints, and indexes. Safe to re-run (idempotent for columns/indexes).
2. **`storage-setup.sql`** — creates the public `wedding-photos` storage bucket and its access policies.
3. *(Optional)* **`seed.sql`** — inserts sensible default content for a fresh site (placeholder couple names, event descriptions, RSVP copy, vendor-form labels). It uses `ON CONFLICT (section) DO NOTHING`, so it **never overwrites** settings you've already configured. Skip it if you'd rather fill everything in from the admin panel.

> **Security note:** `schema.sql` defines exactly one policy per table for `authenticated` (admin) access, plus one public read policy on visible `wedding_info`. The public site reaches guest/vendor data only through the server using the service-role key — **do not** add `anon` policies to `guests`, `guest_members`, or `vendors`. See [SECURITY.md](SECURITY.md).

## 3. Create the admin user

The admin panel is protected by Supabase Auth.

1. In the dashboard, go to **Authentication → Users → Add user** and create your login (email + password). Confirm the email if required.
2. *(Optional)* Add a matching row to `admin_users` for your records:
   ```sql
   insert into public.admin_users (id, email, role)
   values ('<the-auth-user-id>', 'you@example.com', 'owner');
   ```
   RLS currently grants any authenticated user full admin access, so this row is bookkeeping rather than an access gate.

## 4. Configure environment variables

Copy the example file and fill in your values:

```bash
cp .env.example .env.local
```

```ini
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
SUPABASE_SERVICE_ROLE_KEY=<service role key>
# No trailing slash. Used to build QR-code / invite links.
NEXT_PUBLIC_SITE_URL=https://your-domain.com
```

## 5. Run locally

```bash
npm install
npm run dev
```

- Public site: <http://localhost:3000>
- Admin: <http://localhost:3000/admin> (redirects to `/login`)

Log in with the admin user from step 3, then open **Settings** and fill in your
couple names, date, **time zone**, venue, story, schedule, and imagery. See
[CONFIGURATION.md](CONFIGURATION.md) for the full list.

## 6. Deploy to Vercel

1. Push the repo to GitHub and import it into Vercel. Set the **root directory** to `wedding-website`.
2. Add the four environment variables from step 4 in **Vercel → Project → Settings → Environment Variables** (set `NEXT_PUBLIC_SITE_URL` to your production domain).
3. Deploy. Vercel auto-detects Next.js; no extra build config is needed.
4. **Add your custom domain before generating any printed invite.** Set it in
   **Vercel → Domains** and point `NEXT_PUBLIC_SITE_URL` at it.

> [!WARNING]
> **Decide your domain before you print.** An invite's QR code encodes the
> domain the admin was browsing when the image was generated
> (`new URL(request.url).origin`). Generate invites from a `*.vercel.app`
> address and every printed card points there permanently — you cannot recall
> cards that are already in the post. Connect the domain first, then generate
> one test invite and scan it with a real phone before printing the batch.

## 7. Go live

Work through the checklist in [REBRANDING.md](REBRANDING.md) before sending invites —
it confirms every trace of placeholder/other-couple content is replaced and the
security posture is correct.

---

## Environment variables reference

| Variable | Required | Purpose |
|:---------|:--------:|:--------|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Supabase project URL (browser + server). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Public anon key for session auth (RLS-bound). |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Secret key for server-side data access. **Server only.** |
| `NEXT_PUBLIC_SITE_URL` | ✅ | Canonical site origin, no trailing slash. Used for QR/invite links and Open Graph `metadataBase`. |

## npm scripts

| Script | Does |
|:-------|:-----|
| `npm run dev` | Start the dev server (Turbopack). |
| `npm run build` | Production build + type-check. |
| `npm run start` | Serve a production build. |
| `npm run lint` | Run ESLint. |

> This project targets **Next.js 16**, which has breaking changes from earlier
> versions (e.g. middleware is defined in `proxy.ts`). If you edit framework-level
> code, check the bundled docs under `node_modules/next/dist/docs/`.
