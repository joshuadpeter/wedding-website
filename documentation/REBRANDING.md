# Handing the Site to a New Couple

The site is built so that almost everything is settings-driven. This is the checklist
for standing it up for a different couple (or as a product sale).

## What updates automatically (no code, no redeploy)

Once the new couple fills in **Admin → Settings**, all of this follows from the
database:

- Homepage hero, names, date, countdown (and its **time zone**), story, schedule, venue, map, gallery, gifting.
- RSVP page copy and background.
- Invitation text (couple names, date, venue, etc. resolve from settings via template tokens).
- **Browser tab title, meta description, and social/Open Graph cards** — `generateMetadata()` reads the `couple` and `wedding_date` sections.
- **Vendor run-sheet PDF** header/footer — couple names and date come from settings.
- All imagery — uploaded through the admin panel to Supabase Storage.

There are **no hardcoded couple names, dates, or venues** in user-facing output. On a
fresh, unconfigured install, neutral placeholders (`Partner One`, `Partner Two`, empty
date) appear until settings are filled in.

## Go-live checklist

1. **Fresh backend** — new Supabase project; run `schema.sql`, `storage-setup.sql`, and optionally `seed.sql` (see [SETUP.md](SETUP.md)).
2. **Environment** — set the four env vars, including the new `NEXT_PUBLIC_SITE_URL`.
3. **Admin user** — create the couple's login; they should change the password.
4. **Fill settings** — couple names, date, **time zone**, venue + map, story, schedule, gifting, and upload all imagery. Configure the RSVP copy, invite template, and vendor form.
5. **Guests & vendors** — import the guest list (CSV) and add vendors; generate their QR links.
6. **Verify de-branding** — confirm no placeholder or previous-couple content remains:
   - Browser tab + social preview show the new couple (share the URL into a chat to check the OG card).
   - Generate one invite image and one vendor run-sheet PDF; confirm names/date/venue are correct and the run-sheet header uses the calligraphy font.
   - Open the RSVP page for a test token; confirm the confirmation screen shows the right date and venue.
7. **Security** — run the `anon`-policy audit in [SECURITY.md](SECURITY.md); confirm only the `wedding_info` public-read policy exists. Confirm the service-role key is server-only.
8. **Custom domain** (optional) — attach it in Vercel and update `NEXT_PUBLIC_SITE_URL` so QR codes and invites use the real domain.

## Optional product-level customization

These are global product defaults rather than per-wedding settings — change them in
code if you're tailoring the product itself:

- **Fonts & color palette** — `app/layout.tsx` (`next/font`) and `app/globals.css`.
- **Favicon / app icon** — `app/icon.png`.
- **`theme-color`** — `app/layout.tsx`.

## Known follow-ups (not blockers)

- Site theme (accent color, fonts) and favicon are not yet exposed as settings — every deployment shares the same visual identity unless edited in code.
- `lib/database.types.ts` is hand-maintained; regenerate with `supabase gen types typescript` against the live DB if it drifts from `schema.sql`.
- The largest client components (guest/vendor/settings managers) are candidates for a future refactor; they work but are big.
