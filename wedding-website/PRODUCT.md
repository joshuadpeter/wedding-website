# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **The couple (Joshua & Sasha)** — the admins. They plan the guest list, invitations, vendors and seating themselves, at a desk on a laptop. The seating board (`/admin/seating`) is used by the two of them in that setting, not by a planner and not primarily on a phone.
- **Guests** — reach the site through a personal RSVP link/QR on their invitation (`/rsvp/<token>`), and on the day through a venue-entrance QR to the seat finder (`/seating`), on their own phones.
- **Vendors** — a separate RSVP link (`/vendor-rsvp/<token>`) for staff headcounts and meals.

## Product Purpose

A private website for Joshua & Sasha's wedding — Saturday 10 October 2026, Hart's Cut, Chaguaramas, Trinidad (ceremony 2:00 PM, reception 6:00 PM, `America/Port_of_Spain`). It replaces paper RSVPs and spreadsheets: guests respond through personal links, and the couple manage the guest list, invitations, vendors and seating from one admin panel. Success is a smoothly run day where every attending guest finds their seat.

## Positioning

Built for this one wedding by the couple, with the couple's own data, rather than a generic wedding-site template. Everything guest-facing is driven by settings in the database, so the codebase could later be handed to another couple — but **this wedding comes first**; reusability is secondary and must not compromise it.

## Operating Context

- Seating is per person (a primary guest and each named party member), planned on a drag-and-drop board with table capacities and RSVP-status flags; also editable from guest management and the guest CSV.
- Outputs of seating: a printable traditional chart (`/seating-chart`, print-to-PDF), a public seat finder for a venue QR code, and each guest's own table on their RSVP page once the couple switch on seat visibility (currently off).
- Changes are developed against a local Docker copy of production data, after a verified backup, and promoted to production through a PR and CI.

## Capabilities and Constraints

- Stack: Next.js 16 (App Router), Supabase (Postgres, Auth, Storage), Vercel, vanilla CSS modules.
- The admin panel is authenticated-only; the seat finder exposes names and tables only, and is `noindex`.
- **Wedding-week freeze (as of 6 Oct 2026):** only low-risk changes that can be tested locally and shipped by Thursday 8 Oct. Nothing that could disrupt the guest-facing pages on the day.
- Database changes are applied by hand in the Supabase SQL editor; there are no automatic backups on the free tier.

## Brand Commitments

The couple's names, date, venue, story, schedule and imagery live in the database settings and are edited in the admin panel; future work keeps reading them from there rather than hard-coding them.

## Evidence on Hand

Real guest list, party members, 18 tables and 140 seat assignments in the database (and in the 6 Oct 2026 backup). Photos in Supabase Storage. No testimonials or third-party claims exist and none should be invented.

## Product Principles

1. **The day must not break.** Reliability of what guests touch beats any improvement to it, especially this week.
2. **Nobody seated who isn't coming, nobody coming without a seat.** Seating tools exist to make mismatches impossible to miss.
3. **Built for two people at a laptop.** Admin screens optimise for the couple's own planning sessions, not for teams or mobile-first editing.
4. **Guests see only what they need.** Names and tables, never contact details; nothing revealed before the couple choose.
