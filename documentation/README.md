# Wedding Website — Documentation

A configurable, self-hostable wedding website with guest RSVP, vendor management,
QR-code invitations, and an admin dashboard. Everything guest-facing is driven by
settings stored in the database, so the same codebase can be handed to — or sold
to — another couple without touching code.

## Contents

| Doc | What it covers |
|:----|:---------------|
| [SETUP.md](SETUP.md) | Standing up a fresh deployment: Supabase, environment variables, database schema, storage, the first admin user, and deploying to Vercel. |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Tech stack, project structure, data model, and the main request flows (guest RSVP, vendor RSVP, invite generation, admin). |
| [CONFIGURATION.md](CONFIGURATION.md) | Every configurable setting, what it controls, and where to edit it in the admin panel. |
| [SECURITY.md](SECURITY.md) | The security model — auth, Row Level Security, the service-role boundary, tokens, rate limiting, CSP — and the hardening work that has been done. |
| [REBRANDING.md](REBRANDING.md) | Handing the site to a new couple: what to change, what stays automatic, and the go-live checklist. |

## Feature summary

- **Public site** — hero with live countdown, story, event schedule, venue with map, gallery, and a gifting/registry block. All content and imagery are editable in the admin panel.
- **Guest RSVP** — each guest gets a unique QR/link (`/rsvp/<token>`) to a pre-filled RSVP form with per-person party members, dietary notes, and a message. Deadlines are enforced.
- **Invitations** — server-rendered invite images (front + back with QR) built from a dynamic text-layer editor, downloadable for print or digital send.
- **Vendor management** — a separate portal (`/admin/vendors`) tracking vendors, staff headcounts, and vendor meals, with per-vendor RSVP links (`/vendor-rsvp/<token>`) and a printable run-sheet PDF.
- **Admin dashboard** — guest CRUD, CSV import/export, RSVP analytics, and a full settings editor for all of the above.

## Tech stack

Next.js 16 (App Router) · Supabase (PostgreSQL + Auth + Storage) · Vercel · vanilla CSS.
See [ARCHITECTURE.md](ARCHITECTURE.md) for details.

> **Note on this repo:** the app lives in `wedding-website/`. Planning notes are in
> `plans/`. This `documentation/` folder is the reference for operating and reselling
> the product.
