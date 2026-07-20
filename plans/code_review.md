# Code Review — Wedding Website

**Reviewer**: Lead Developer Review  
**Date**: July 4, 2026  
**Scope**: Full codebase audit — architecture, security, correctness, performance, code quality

---

## 🔴 Critical — Must Fix Before Deployment

### 1. Security: `supabaseAdmin` service role key is exposed to the client bundle

**File**: [supabase.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/lib/supabase.ts)

The `supabaseAdmin` client is created at module-level with `createClient()` from `@supabase/supabase-js` using `SUPABASE_SERVICE_ROLE_KEY`. It is then imported directly into [RSVPClient page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/rsvp/%5Btoken%5D/page.tsx#L2) and [actions.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/rsvp/%5Btoken%5D/actions.ts#L3).

While the `actions.ts` file has `'use server'` and the page is a Server Component (so the key isn't literally sent to the browser), this pattern is fragile:
- The fallback `'dummy_key'` on [line 16](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/lib/supabase.ts#L16) means the module **will not throw** if the env var is missing — it silently creates a broken client.
- The `console.warn` on [line 9](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/lib/supabase.ts#L9) runs at module-load time (including during build), making it noisy and easy to miss when it actually matters.

**Recommendation**: Throw at runtime if the key is missing (in non-build contexts). Add a `server-only` import guard:
```ts
import 'server-only'; // Prevents accidental client-side import
```

---

### 2. Security: RLS grants `anon` full access to all tables

**File**: [schema.sql](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/supabase/schema.sql#L107)

```sql
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
```

This grants the **anonymous** Supabase role (used by the `NEXT_PUBLIC_SUPABASE_ANON_KEY`) full `INSERT`, `UPDATE`, `DELETE` on every table. Combined with no RLS policies for `anon`, anyone who extracts the `ANON_KEY` from the client bundle could directly:
- Delete all guests
- Modify RSVP statuses
- Insert fake guests

> [!CAUTION]
> The anon key is embedded in every page load (`NEXT_PUBLIC_SUPABASE_ANON_KEY`). The only thing protecting your data right now is that nobody knows to look for it. This is a **deployment blocker**.

**Recommendation**: Remove `anon` from the `GRANT ALL` statement. The RSVP page already correctly uses `supabaseAdmin` (service role) which bypasses RLS entirely. The anon key should have **zero** write permissions.

---

### 3. Security: `deleteGuest` has no authorization check

**File**: [guests/actions.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/guests/actions.ts#L40-L44)

```ts
export async function deleteGuest(id: string) {
  const supabase = await createClient();
  await supabase.from('guests').delete().eq('id', id);
  revalidatePath('/admin', 'layout');
}
```

Server Actions are publicly reachable HTTP endpoints. Any user can call this function with a guest ID without being authenticated. The `createClient()` here uses the session-based client, so RLS *should* protect it — but only if RLS policies are correctly configured (and as noted above, `anon` currently has full access).

**Recommendation**: Add an explicit auth check at the top of every admin server action:
```ts
const { data: { user } } = await supabase.auth.getUser();
if (!user) throw new Error('Unauthorized');
```

---

### 4. Data Integrity: Race condition in `access_count` increment

**File**: [rsvp/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/rsvp/%5Btoken%5D/page.tsx#L38-L44)

```ts
await supabaseAdmin
  .from('guests')
  .update({ 
    access_count: (guest.access_count || 0) + 1,
    last_accessed_at: new Date().toISOString()
  })
  .eq('id', guest.id);
```

This is a classic read-then-write race condition. If two people open the same RSVP link simultaneously, both will read `access_count = 5` and both will write `6`, losing one increment. 

**Recommendation**: Use a Postgres RPC call or raw SQL: `access_count = access_count + 1`.

---

## 🟠 High — Should Fix

### 5. Missing `wedding_info` table in TypeScript types

**File**: [database.types.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/lib/database.types.ts)

The `wedding_info` table exists in [schema.sql](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/supabase/schema.sql#L53-L61) but is completely absent from the `Database` type definition. This means every query against `wedding_info` is untyped, and the `as any` casts scattered through [settings/actions.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/settings/actions.ts) are a symptom of this gap.

**Recommendation**: Add the `wedding_info` table to `database.types.ts`, then remove all `as any` casts.

---

### 6. Excessive `as any` type assertions everywhere

The following files use `as any` to work around type errors:

| File | Lines | Purpose |
|------|-------|---------|
| [guests/actions.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/guests/actions.ts) | L30, L58 | Insert casts |
| [settings/actions.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/settings/actions.ts) | L41, L50 | Update/insert casts |
| [rsvp/actions.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/rsvp/%5Btoken%5D/actions.ts) | L44 | Update cast |
| [page.tsx (root)](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/page.tsx) | L15 | Reduce accumulator |
| [LandingClient.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/LandingClient.tsx) | L61 | `infoData: any` prop |

Every `as any` is a gap in your safety net. When types are correct, TypeScript catches bugs at build time. This many casts means you're effectively running untyped JavaScript in critical paths.

**Recommendation**: Fix the root cause (missing types in `database.types.ts`) and replace `any` with proper interfaces.

---

### 7. `rsvp_status` is a VARCHAR, not an enum — no database-level constraint

**File**: [schema.sql](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/supabase/schema.sql#L21)

```sql
rsvp_status VARCHAR NOT NULL DEFAULT 'pending', -- 'pending', 'attending', 'declined'
```

There is nothing at the database level preventing someone from inserting `rsvp_status = 'maybe'` or any arbitrary string. Your TypeScript types define it as `'pending' | 'attending' | 'declined'`, but those `as any` casts bypass that protection.

**Recommendation**: Add a `CHECK` constraint or use a Postgres `ENUM` type:
```sql
ALTER TABLE public.guests 
ADD CONSTRAINT valid_rsvp_status 
CHECK (rsvp_status IN ('pending', 'attending', 'declined'));
```

---

### 8. Hardcoded venue and ceremony details in RSVPClient

**File**: [RSVPClient.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/rsvp/%5Btoken%5D/RSVPClient.tsx#L72-L75)

```tsx
<p style={{...}}>October 10, 2026</p>
<p>Ceremony begins at 4:00 PM</p>
<p>The Grand Estate</p>
```

The Settings page lets the admin dynamically update the ceremony time and venue name. But the RSVP confirmation view has these values completely hardcoded. If the admin changes the venue, the RSVP page will still show "The Grand Estate" and "4:00 PM".

**Recommendation**: Pass the dynamic `wedding_info` data to the RSVP page, or at minimum share constants.

---

### 9. Debug `alert()` left in production code

**File**: [GuestManager.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/guests/GuestManager.tsx#L59)

```ts
alert(`File selected: ${file.name}. Starting import...`);
```

This was a debugging aid from troubleshooting the file picker issue. It should not ship to production — guests (or the admin) should not see browser `alert()` popups during normal operation.

**Recommendation**: Remove the alert, or replace with a proper toast/notification UI.

---

## 🟡 Medium — Improve

### 10. `saveSettings` makes 3 sequential DB round-trips

**File**: [settings/actions.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/settings/actions.ts#L27-L51)

The `for...of` loop issues up to **6 sequential queries** (one `SELECT` + one `UPDATE/INSERT` per section). This should be a single `upsert()` call:

```ts
await supabase
  .from('wedding_info')
  .upsert(settingsToSave, { onConflict: 'section' });
```

This requires a unique constraint on `section`, which should exist anyway.

---

### 11. CSV Export doesn't properly escape field values

**File**: [GuestManager.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/guests/GuestManager.tsx#L30-L53)

The export wraps fields in double quotes and escapes internal quotes with `""`, which is correct RFC 4180 behavior. However, it doesn't handle **newlines** within fields (e.g., a dietary restriction of `"No nuts\nNo dairy"` would break the CSV row structure). PapaParse handles this correctly on import — you should use `Papa.unparse()` for export too for consistency and correctness.

---

### 12. Memory leak potential: `URL.createObjectURL` never revoked

**File**: [GuestManager.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/guests/GuestManager.tsx#L48-L52)

```ts
const url = URL.createObjectURL(blob);
const link = document.createElement('a');
link.setAttribute('href', url);
link.setAttribute('download', 'wedding_guest_list.csv');
link.click();
// Missing: URL.revokeObjectURL(url)
```

Each call to `createObjectURL` allocates memory that persists until the page is unloaded or explicitly revoked.

---

### 13. `invite-not-found` page is unreachable

**File**: [invite-not-found/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/invite-not-found/page.tsx)

The RSVP page calls `notFound()` when a token is invalid ([rsvp/page.tsx L34](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/rsvp/%5Btoken%5D/page.tsx#L34)), which renders the Next.js built-in `not-found.tsx` — **not** your custom `/invite-not-found` page. That page would only be reached if someone manually navigated to `/invite-not-found`.

**Recommendation**: Either create an `app/rsvp/[token]/not-found.tsx` component (which Next.js will use for `notFound()` calls from that segment), or redirect to `/invite-not-found` explicitly instead of calling `notFound()`.

---

### 14. Two Supabase client patterns for admin operations

The codebase uses **two different Supabase clients** for admin operations:
- `createClient()` from `@/utils/supabase/server` — uses the **anon key** with session cookies (used in [guests/actions.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/guests/actions.ts) and [settings/actions.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/settings/actions.ts))
- `supabaseAdmin` from `@/lib/supabase` — uses the **service role key**, bypasses RLS (used in [rsvp/actions.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/rsvp/%5Btoken%5D/actions.ts) and [rsvp/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/rsvp/%5Btoken%5D/page.tsx))

This split is **intentional and correct** — admin uses session-based auth, RSVP uses service role for unauthenticated guests. But it's confusing and undocumented. Anyone maintaining this code will wonder why there are two clients.

**Recommendation**: Add a comment to `lib/supabase.ts` explaining this is the **public-facing** client for unauthenticated operations, and rename it to something clearer like `supabaseService` or `supabasePublicAdmin`.

---

## 🔵 Low — Nice to Have

### 15. `useRevealOnScroll` has a missing dependency warning

**File**: [LandingClient.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/LandingClient.tsx#L25-L48)

```ts
useEffect(() => {
  // ...uses `options` but it's not in the dependency array
}, []); // ← ESLint exhaustive-deps warning
```

The `options` parameter is used inside the effect but not listed as a dependency. This is safe because the hook is only called with static empty objects, but it's a lint warning that should be cleaned up.

---

### 16. Inconsistent inline styles vs CSS modules

[RSVPClient.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/rsvp/%5Btoken%5D/RSVPClient.tsx) mixes CSS modules with heavy inline `style={{}}` props (lines 34, 43, 65, 70-75, 78, 83, 87, 205, 211, 217). This makes the styling harder to maintain, debug, and override. Some of these (like `flex: 1, margin: 0`) were added to fix the button alignment issue — they should be moved into the CSS module now that they're stable.

---

### 17. Dashboard metric colors use inline hex values

**File**: [admin/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/page.tsx#L48-L60)

```tsx
style={{ color: '#10b981' }}  // Attending
style={{ color: '#ef4444' }}  // Declined
style={{ color: '#f59e0b' }}  // Pending
```

These should use CSS custom properties from your design system (`globals.css`) for consistency. If you ever tweak your color palette, these will be left behind.

---

### 18. `jsconfig.json` exists alongside `tsconfig.json`

**Files**: [jsconfig.json](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/jsconfig.json) and [tsconfig.json](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/tsconfig.json)

The project is TypeScript. The `jsconfig.json` is redundant and may cause IDE confusion. Delete it.

---

### 19. No loading or error states for server components

Pages like [admin/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/page.tsx) and [guests/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/wedding-website/app/admin/guests/page.tsx) have no `loading.tsx` or `error.tsx` siblings. When the Supabase query is slow or fails, users see a blank white screen or the raw error div. Next.js App Router has first-class support for `loading.tsx` (Suspense boundary) and `error.tsx` (Error boundary) — use them.

---

### 20. Dual `package-lock.json` files

The build warning from earlier flagged this:
```
We detected multiple lockfiles
```

There's a `package-lock.json` in both the repo root (`/WeddingWebsite/`) and in `/WeddingWebsite/wedding-website/`. The root one is likely stale or accidental. Delete it to clean up the warning.

---

## Summary

| Severity | Count | Key Theme |
|----------|-------|-----------|
| 🔴 Critical | 4 | Security holes (RLS grants, missing auth checks, service key exposure pattern) |
| 🟠 High | 5 | Data integrity, type safety, hardcoded values |
| 🟡 Medium | 5 | Performance, dead code, client architecture |
| 🔵 Low | 6 | Code quality, consistency, polish |

> [!IMPORTANT]
> **Items 1-3 (security) are deployment blockers.** The rest can be addressed incrementally. The codebase is well-structured overall — the file organization, naming conventions, and separation of concerns are clean. These findings are typical of a project that's been iterated on rapidly.

Let me know which items you want to tackle, or if you'd like me to start fixing the critical ones immediately.
