# Configuration Reference

All guest-facing content is stored in the `wedding_info` table and edited from the
admin panel — **Admin → Settings**. No code changes are needed to run the site for a
different couple. Each setting is one row keyed by `section`; simple sections store a
string in `content`, richer ones store JSON.

Defaults for the JSON sections live in one place: `lib/settings-defaults.ts`.

## Settings tabs (Admin → Settings)

### Homepage

| Section (`section`) | Controls |
|:--------------------|:---------|
| `couple` | Partner 1 (`title`) and Partner 2 (`content`) names — used across the site, invites, metadata, and the vendor run-sheet. |
| `hero_label` | Optional small line above the names in the hero (e.g. "Together with their families"). Blank hides it. |
| `theme` | **Branding** — optional accent colour (validated hex) and uploaded favicon URL. JSON. Blank accent → the built-in dusty-blue theme; no favicon → the built-in icon. |
| `wedding_date` | Display date (`title`) and default ceremony time (`content`). |
| `wedding_timezone` | IANA time zone anchoring the countdown timer. Dropdown of common zones. |
| `our_story` | "Our Story" heading + body. |
| `ceremony`, `cocktail`, `reception` | Per-event time, description, and (ceremony) guest arrival time. JSON. |
| `schedule` | Timeline of day-of events (time, title, description, icon, ceremony-only flag). JSON array. |
| `venue` | Venue name (`title`) + address (`content`). |
| `venue_map_url` | "Get directions" link (validated to `https:`). |
| `venue_map_embed` | Google Maps embed URL for the inline map (validated to Google Maps hosts). |
| `story_photo` | Uploaded story image URL. |
| `gallery` | Photo gallery — array of `{ url, caption }`. JSON. Rendered as a hover-to-expand carousel; capped at **20 photos** (`GALLERY_MAX` in `SettingsForm.tsx`). |
| `gifting` | Registry/gifting block: visibility, show-on-decline, heading, message, payment link (`https:` only). JSON. |

### RSVP Page

| Section | Controls |
|:--------|:---------|
| `rsvp_content` | All RSVP-page copy: greeting, accept/decline labels, thank-you and decline messages, party prompts, solo message, submit label, background image, and the **ceremony** question/hint/option labels. `{name}` is interpolated. JSON. |
| `rsvp_expired` | Message shown when a token's RSVP deadline has passed. |

### Invitations

| Section | Controls |
|:--------|:---------|
| `invite_template` | Page 1 / page 2 background images and the dynamic **text-layer** arrays (per-layer font, size, color, spacing, position, transform, and a resolved content type such as `partner1`, `venue_name`, `qr_code`, or freeform text). Edited visually in the Invite Editor. JSON. |

Template tokens available in text layers include `{guest_name}`, `{partner1}`,
`{partner2}`, `{wedding_date}`, `{ceremony_time}`, `{venue_name}`, `{venue_address}`,
and `{rsvp_deadline}` — they resolve from settings and per-guest data at render time.

`{guest_name}` renders the main guest + second guest's first names, then `+N` for the
rest of the party — e.g. `Alex Smith` (solo), `Alex & Jordan` (2), `Alex & Jordan +2`
(4), or `Alex +3` when only the primary is named. See `lib/guest-name.ts`.

### Vendor Form

| Section | Controls |
|:--------|:---------|
| `vendor_form` | Design (background, card color/radius, accent), typography (heading/body font, size, color), content (heading, subheading, submit label, thank-you title/body), and default field visibility for the vendor RSVP form. JSON. |

## Imagery

No couple photos are committed to the repo. All images (story photo, gallery, RSVP
background, invite backgrounds, vendor-form background) are **uploaded at runtime** via
the admin panel to the Supabase `wedding-photos` bucket and referenced by public URL.
A new couple swaps every image without redeploying.

## Things that are *not* yet settings-driven

These are consistent product defaults; change them in code if you're customizing the
product itself rather than running one wedding:

- **Site fonts** — `app/layout.tsx` (`next/font`) and `app/globals.css`. The serif/sans pairing is global. (The **accent colour** *is* now settings-driven via `theme` — see Homepage above.)
- **Favicon** — a `theme.faviconUrl` setting overrides it when set; the built-in fallback is `app/icon.png`.
- **`theme-color`** meta — `app/layout.tsx`.
- **Currency/locale formatting** — not applicable today; gifting uses a free-text link, so there's no money formatting to configure.

SEO/social metadata **is** settings-driven: `app/layout.tsx` `generateMetadata()`
builds the title, description, and Open Graph tags from the `couple` and `wedding_date`
sections, so social shares and browser tabs show the configured couple automatically.
