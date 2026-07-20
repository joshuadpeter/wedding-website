# Claude Fixes — Wedding Website Defect Remediation

**Created**: July 4, 2026
**Source**: Lead developer code review (see `code_review.md` artifact)
**Status**: ✅ All 20 defects fixed

---

## How to Use This File

This is a self-contained fix guide. Each defect has:
- A checkbox to track completion
- The exact file(s) and line numbers affected
- A description of the problem
- Step-by-step fix instructions
- A verification step

Work through defects in order — Critical first, then High, Medium, Low.
After each fix, mark the checkbox `[x]` and note any deviations.

---

## 🔴 Critical — Deployment Blockers

### DEFECT-001: `supabaseAdmin` missing `server-only` import guard
- [x] **Fixed** — Added `server-only` import, replaced warn+fallback with throw, added documentation.
- **File**: `wedding-website/lib/supabase.ts`
- **Lines**: 1-23
- **Problem**: The `supabaseAdmin` client uses `SUPABASE_SERVICE_ROLE_KEY` but has no protection against accidental client-side import. The fallback `'dummy_key'` on line 16 silently creates a broken client instead of throwing.
- **Fix Steps**:
  1. Run `npm install server-only` in the `wedding-website` directory.
  2. Add `import 'server-only';` as the very first line of `lib/supabase.ts`.
  3. Replace the `console.warn` + fallback pattern with a runtime throw:
     ```ts
     if (!supabaseUrl || !supabaseServiceKey) {
       throw new Error(
         'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Check .env.local'
       );
     }
     ```
  4. Remove the `|| 'http://localhost:54321'` and `|| 'dummy_key'` fallbacks from the `createClient` call.
  5. Add a clarifying comment: `// Service-role client for unauthenticated public pages (RSVP). Never import on client side.`
- **Verify**: Run `npm run build`. It should compile cleanly. If any client component accidentally imports this file, the build will fail with a clear error.

---

### DEFECT-002: RLS grants `anon` full access to all tables
- [x] **Fixed** — Removed `anon` from `GRANT ALL`, added `SELECT`-only grant on `wedding_info`, added RLS policy for `anon` reads.
- **File**: `wedding-website/supabase/schema.sql`
- **Lines**: 106-107
- **Problem**: `GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;` gives the anonymous role (public anon key) full read/write/delete on every table. Anyone who extracts the anon key from the client JS bundle can directly manipulate the database.
- **Fix Steps**:
  1. In `schema.sql`, replace line 107 with:
     ```sql
     GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
     GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
     GRANT SELECT ON public.wedding_info TO anon;
     ```
  2. This gives:
     - `anon`: Can only **read** `wedding_info` (needed for the public landing page).
     - `authenticated`: Full access (admin users).
     - `service_role`: Full access (server-side RSVP operations, bypasses RLS).
  3. Add an RLS policy for anon read on `wedding_info`:
     ```sql
     CREATE POLICY "Public can read wedding_info"
     ON public.wedding_info FOR SELECT
     TO anon
     USING (is_visible = true);
     ```
  4. **If the database is already deployed**: Run the equivalent `REVOKE` + `GRANT` statements against the live database via the Supabase SQL Editor:
     ```sql
     REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
     GRANT SELECT ON public.wedding_info TO anon;
     ```
- **Verify**: After applying, try querying `guests` table using only the anon key (e.g., via Supabase client in a browser console). It should return a permissions error.

---

### DEFECT-003: Admin server actions have no authorization checks
- [x] **Fixed** — Created `lib/auth.ts` with `requireAuth()` helper. Wired into all 4 admin server actions (`addGuest`, `deleteGuest`, `importGuests`, `saveSettings`). Also added error handling to `deleteGuest` and documented both Supabase clients (DEFECT-014 partial).
- **Files**:
  - `wedding-website/app/admin/guests/actions.ts` — `addGuest` (L7), `deleteGuest` (L40), `importGuests` (L46)
  - `wedding-website/app/admin/settings/actions.ts` — `saveSettings` (L6)
- **Problem**: Server Actions are publicly callable HTTP endpoints. None of these functions verify that the caller is an authenticated admin user. If RLS is the only protection, the `as any` casts and the anon grant (DEFECT-002) create a bypass path.
- **Fix Steps**:
  1. Create a shared auth helper in a new file `wedding-website/lib/auth.ts`:
     ```ts
     import { createClient } from '@/utils/supabase/server';

     export async function requireAuth() {
       const supabase = await createClient();
       const { data: { user } } = await supabase.auth.getUser();
       if (!user) {
         throw new Error('Unauthorized: You must be logged in to perform this action.');
       }
       return { supabase, user };
     }
     ```
  2. In `guests/actions.ts`, update each function:
     - `addGuest`: Replace `const supabase = await createClient();` with `const { supabase } = await requireAuth();`
     - `deleteGuest`: Same replacement. Also add error handling for the delete result.
     - `importGuests`: Same replacement.
  3. In `settings/actions.ts`, update `saveSettings`:
     - Replace `const supabase = await createClient();` with `const { supabase } = await requireAuth();`
  4. Add `import { requireAuth } from '@/lib/auth';` to both action files. Remove the now-unused direct `createClient` import if no other usage remains.
- **Verify**: Stop the dev server, clear cookies, then try calling `deleteGuest('some-id')` from a browser console fetch — it should return an Unauthorized error.

---

### DEFECT-004: Race condition in `access_count` increment
- [x] **Fixed** — Added `increment_access_count` Postgres RPC function to schema. Updated RSVP page to use `supabaseAdmin.rpc()` call. Also added DEFECT-007 (CHECK constraint) and DEFECT-010 (UNIQUE constraint) to the schema at the same time.
- **File**: `wedding-website/app/rsvp/[token]/page.tsx`
- **Lines**: 38-44
- **Problem**: The read-then-write pattern `(guest.access_count || 0) + 1` causes lost increments under concurrent access. Two simultaneous page loads both read `5` and both write `6`.
- **Fix Steps**:
  1. Create a Postgres RPC function. Add to `supabase/schema.sql`:
     ```sql
     CREATE OR REPLACE FUNCTION increment_access_count(guest_id UUID)
     RETURNS void AS $$
     BEGIN
       UPDATE public.guests
       SET access_count = COALESCE(access_count, 0) + 1,
           last_accessed_at = now()
       WHERE id = guest_id;
     END;
     $$ LANGUAGE plpgsql SECURITY DEFINER;
     ```
  2. If database is already deployed, run the above in Supabase SQL Editor.
  3. In `rsvp/[token]/page.tsx`, replace lines 38-44 with:
     ```ts
     await supabaseAdmin.rpc('increment_access_count', { guest_id: guest.id });
     ```
  4. Add `increment_access_count` to the `Functions` section in `database.types.ts`.
- **Verify**: The page should still load and the access count should still increment (check via admin panel or Supabase dashboard).

---

## 🟠 High — Should Fix

### DEFECT-005: Missing `wedding_info` table in TypeScript types
- [x] **Fixed** — Added `wedding_info` Row/Insert/Update types and `increment_access_count` function type to `database.types.ts`.
- **File**: `wedding-website/lib/database.types.ts`
- **Problem**: The `wedding_info` table exists in the schema but is absent from the TypeScript `Database` type, causing all queries against it to be untyped.
- **Fix Steps**:
  1. Add the following inside `Tables: {` in `database.types.ts`, after the `access_logs` block:
     ```ts
     wedding_info: {
       Row: {
         id: string
         section: string
         title: string
         content: string | null
         sort_order: number | null
         is_visible: boolean | null
         updated_at: string
       }
       Insert: {
         id?: string
         section: string
         title: string
         content?: string | null
         sort_order?: number | null
         is_visible?: boolean | null
         updated_at?: string
       }
       Update: {
         id?: string
         section?: string
         title?: string
         content?: string | null
         sort_order?: number | null
         is_visible?: boolean | null
         updated_at?: string
       }
     }
     ```
- **Verify**: After adding, check that the `settings/actions.ts` and `page.tsx` queries no longer need `as any` casts.

---

### DEFECT-006: Remove all `as any` type assertions
- [x] **Fixed** — Typed `WeddingInfoMap` (exported from `page.tsx`), typed `LandingClient` prop, typed particles state, typed settings action state, typed guest action state, used `GuestInsert` type. Only 1 documented `as any` remains (Supabase generic boundary in `rsvp/actions.ts`).
- **Files**:
  - `wedding-website/app/admin/guests/actions.ts` — Lines 30, 58
  - `wedding-website/app/admin/settings/actions.ts` — Lines 41, 50
  - `wedding-website/app/rsvp/[token]/actions.ts` — Line 44
  - `wedding-website/app/page.tsx` — Line 15
  - `wedding-website/app/LandingClient.tsx` — Line 61 (`infoData: any`)
  - `wedding-website/app/admin/settings/page.tsx` — Line 14
- **Problem**: `as any` bypasses TypeScript's type checking in critical database operations.
- **Fix Steps**:
  1. **Prerequisite**: Complete DEFECT-005 first (add `wedding_info` types).
  2. For `guests/actions.ts`: Remove `as any` from `.insert()` calls. The insert payload should match the `Insert` type now.
  3. For `settings/actions.ts`: Remove `as any` from `.update()` and `.insert()` calls.
  4. For `rsvp/actions.ts`: Remove `as any` from the `.update()` call.
  5. For `page.tsx` and `settings/page.tsx`: Type the reduce accumulator as `Record<string, Database['public']['Tables']['wedding_info']['Row']>` instead of `any`.
  6. For `LandingClient.tsx`: Replace `infoData: any` with a proper type:
     ```ts
     type WeddingInfoMap = Record<string, { title: string; content: string | null }>;
     ```
  7. For `settings/actions.ts` `prevState`: Replace `any` with `{ success: boolean; timestamp: number } | null`.
  8. For `guests/actions.ts` `prevState`: Replace `any` with `{ success?: boolean; error?: string } | null`.
- **Verify**: Run `npm run build`. The build should succeed with zero type errors and zero `as any` remaining. Grep to confirm: `grep -r "as any" app/ lib/`.

---

### DEFECT-007: `rsvp_status` has no database-level constraint
- [x] **Fixed** — Added CHECK constraint in schema.sql (done as part of DEFECT-004 schema update).
- **File**: `wedding-website/supabase/schema.sql`
- **Line**: 21
- **Problem**: Nothing prevents inserting arbitrary strings like `'maybe'` into `rsvp_status`.
- **Fix Steps**:
  1. Add to `schema.sql` after the table definition:
     ```sql
     ALTER TABLE public.guests
     ADD CONSTRAINT valid_rsvp_status
     CHECK (rsvp_status IN ('pending', 'attending', 'declined'));
     ```
  2. If already deployed, run in Supabase SQL Editor.
- **Verify**: Try inserting a row with `rsvp_status = 'invalid'` via Supabase SQL Editor — it should fail.

---

### DEFECT-008: Hardcoded venue/time in RSVPClient confirmation view
- [x] **Fixed** — RSVP page now fetches `wedding_info` and passes `ceremonyTime` and `venueName` as props to `RSVPClient`.
- **File**: `wedding-website/app/rsvp/[token]/RSVPClient.tsx`
- **Lines**: 72-75
- **Problem**: The "Your Response" view shows hardcoded "October 10, 2026", "4:00 PM", and "The Grand Estate" even though these are configurable via the Settings page.
- **Fix Steps**:
  1. In `rsvp/[token]/page.tsx`, fetch `wedding_info` data:
     ```ts
     const { data: infoList } = await supabaseAdmin
       .from('wedding_info')
       .select('*');
     const infoData = (infoList || []).reduce((acc: any, item: any) => {
       acc[item.section] = item;
       return acc;
     }, {});
     ```
  2. Pass the relevant data to `RSVPClient`:
     ```tsx
     <RSVPClient
       guest={guest}
       token={token}
       ceremonyTime={infoData.ceremony?.content || '4:00 PM'}
       venueName={infoData.venue?.title || 'The Grand Estate'}
     />
     ```
  3. Update `RSVPClient` props interface to accept `ceremonyTime` and `venueName`.
  4. Replace hardcoded strings on lines 72-75 with the props.
- **Verify**: Change ceremony time in admin Settings, then view an already-responded RSVP page — it should reflect the updated time.

---

### DEFECT-009: Debug `alert()` left in production code
- [x] **Fixed** — Removed the debug alert from `GuestManager.tsx`.
- **File**: `wedding-website/app/admin/guests/GuestManager.tsx`
- **Line**: 59
- **Problem**: `alert(\`File selected: ${file.name}. Starting import...\`)` is a leftover debugging artifact.
- **Fix Steps**:
  1. Delete line 59 entirely.
  2. Optionally, replace with a non-blocking UI indicator (the `isImporting` state already exists and could drive a visual spinner or status text).
- **Verify**: Import a CSV file — no browser alert should appear.

---

## 🟡 Medium — Improve

### DEFECT-010: `saveSettings` makes 3+ sequential DB round-trips
- [x] **Fixed** — UNIQUE constraint on `section` added to schema. Replaced 6-query loop with single `upsert()` call. Also typed the action properly.
- **File**: `wedding-website/app/admin/settings/actions.ts`
- **Lines**: 27-51
- **Problem**: The `for...of` loop issues up to 6 sequential queries (SELECT + UPDATE/INSERT per section).
- **Fix Steps**:
  1. Add a unique constraint on `wedding_info.section` in `schema.sql`:
     ```sql
     ALTER TABLE public.wedding_info ADD CONSTRAINT unique_section UNIQUE (section);
     ```
  2. Replace the entire `for...of` loop with a single upsert:
     ```ts
     const { error } = await supabase
       .from('wedding_info')
       .upsert(
         settingsToSave.map(item => ({
           ...item,
           updated_at: new Date().toISOString()
         })),
         { onConflict: 'section' }
       );

     if (error) {
       return { success: false, error: error.message };
     }
     ```
  3. If database is already deployed, run `ALTER TABLE` in Supabase SQL Editor first.
- **Verify**: Save settings — should work identically but complete faster. Check Supabase logs to confirm a single query.

---

### DEFECT-011: CSV export doesn't handle newlines in fields
- [x] **Fixed** — Replaced manual CSV construction with `Papa.unparse()`. Also added `URL.revokeObjectURL()` (covers DEFECT-012).
- **File**: `wedding-website/app/admin/guests/GuestManager.tsx`
- **Lines**: 30-53 (`exportCsv` function)
- **Problem**: Manual CSV construction doesn't handle newlines within field values. A dietary restriction like `"No nuts\nNo dairy"` would corrupt the CSV.
- **Fix Steps**:
  1. Replace the entire `exportCsv` function body with `Papa.unparse()`:
     ```ts
     const exportCsv = () => {
       const csvData = guests.map(g => ({
         'First Name': g.first_name,
         'Last Name': g.last_name,
         'Email': g.email || '',
         'Party Size': g.party_size,
         'Status': g.rsvp_status,
         'Attending Count': g.attending_count || 0,
         'Dietary Restrictions': g.dietary_restrictions || '',
         'Message': g.message || '',
         'Link': `${baseUrl}/rsvp/${g.invite_token}`
       }));

       const csv = Papa.unparse(csvData);
       const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
       const url = URL.createObjectURL(blob);
       const link = document.createElement('a');
       link.setAttribute('href', url);
       link.setAttribute('download', 'wedding_guest_list.csv');
       link.click();
       URL.revokeObjectURL(url);
     };
     ```
  2. This also fixes DEFECT-012 (memory leak) by adding `URL.revokeObjectURL(url)`.
- **Verify**: Add a guest with a multi-line dietary restriction, export CSV, re-import it — data should round-trip cleanly.

---

### DEFECT-012: `URL.createObjectURL` never revoked (memory leak)
- [x] **Fixed** — Covered by DEFECT-011 rewrite.
- **File**: `wedding-website/app/admin/guests/GuestManager.tsx`
- **Lines**: 48-52
- **Problem**: Each CSV export allocates memory for the blob URL that is never freed.
- **Fix**: Addressed as part of DEFECT-011 — the `Papa.unparse` rewrite includes `URL.revokeObjectURL(url)`.

---

### DEFECT-013: `invite-not-found` page is unreachable
- [x] **Fixed** — Created `app/rsvp/[token]/not-found.tsx` that reuses the existing CSS from `invite-not-found/`.
- **Files**:
  - `wedding-website/app/invite-not-found/page.tsx` (dead code)
  - `wedding-website/app/rsvp/[token]/page.tsx` (line 34: `notFound()`)
- **Problem**: `notFound()` renders the nearest `not-found.tsx` in the route segment, not the `/invite-not-found` page.
- **Fix Steps** (Option A — recommended):
  1. Create `wedding-website/app/rsvp/[token]/not-found.tsx` by moving the content from `invite-not-found/page.tsx`:
     ```tsx
     import Link from 'next/link';
     import styles from '@/app/invite-not-found/not-found.module.css';

     export default function RSVPNotFound() {
       return (
         <main className={styles.container}>
           <div className={styles.content}>
             <h1 className={styles.title}>Invitation Not Found</h1>
             <p className={styles.message}>
               We couldn&apos;t find an invitation matching that link. Please check
               that you copied the link correctly from your invitation, or contact
               us directly if you believe this is an error.
             </p>
             <Link href="/" className={styles.button}>
               Return Home
             </Link>
           </div>
         </main>
       );
     }
     ```
  2. Keep the `invite-not-found/` directory and its CSS as a shared resource, or move the CSS to the `rsvp/[token]/` directory.
  3. The `notFound()` call on line 34 of `page.tsx` will now correctly render this component.
- **Verify**: Navigate to `http://localhost:3000/rsvp/invalid-token-here` — should show the styled "Invitation Not Found" page instead of a generic 404.

---

### DEFECT-014: Two Supabase client patterns are undocumented
- [x] **Fixed** — Added JSDoc comments to both `lib/supabase.ts` and `utils/supabase/server.ts` explaining their roles.
- **Files**:
  - `wedding-website/lib/supabase.ts`
  - `wedding-website/utils/supabase/server.ts`
- **Problem**: Two different Supabase client factories exist with no documentation explaining why.
- **Fix Steps**:
  1. Add a block comment at the top of `lib/supabase.ts`:
     ```ts
     /**
      * Service-role Supabase client — bypasses Row Level Security.
      *
      * USE ONLY in server-side code for operations that serve unauthenticated
      * users (e.g., RSVP page lookups and submissions). This client uses the
      * SUPABASE_SERVICE_ROLE_KEY, which must NEVER be exposed to the browser.
      *
      * For authenticated admin operations, use `createClient()` from
      * `@/utils/supabase/server` instead — it uses the session-based anon key
      * and respects RLS policies.
      */
     ```
  2. Add a similar comment at the top of `utils/supabase/server.ts`:
     ```ts
     /**
      * Session-based Supabase client — respects Row Level Security.
      *
      * Use this for all authenticated admin operations (guest management,
      * settings, dashboard). The client reads the user's auth session from
      * cookies and queries are scoped by RLS policies.
      *
      * For unauthenticated public-facing operations (RSVP), use
      * `supabaseAdmin` from `@/lib/supabase` instead.
      */
     ```
- **Verify**: Read the comments and confirm they accurately describe the usage pattern.

---

## 🔵 Low — Nice to Have

### DEFECT-015: `useRevealOnScroll` missing ESLint exhaustive-deps
- [x] **Fixed** — Removed unused `options` parameter, hardcoded the threshold. Done as part of DEFECT-006 LandingClient rewrite.
- **File**: `wedding-website/app/LandingClient.tsx`
- **Lines**: 25-48
- **Problem**: The `options` parameter is used inside the `useEffect` but not listed in the dependency array.
- **Fix Steps**:
  1. Since `options` is always a static empty object, simplify by removing the parameter entirely and hardcoding the threshold:
     ```ts
     function useRevealOnScroll() {
       const ref = useRef(null);
       const [isVisible, setIsVisible] = useState(false);

       useEffect(() => {
         const el = ref.current;
         if (!el) return;

         const observer = new IntersectionObserver(
           ([entry]) => {
             if (entry.isIntersecting) {
               setIsVisible(true);
               observer.unobserve(el);
             }
           },
           { threshold: 0.15 }
         );

         observer.observe(el);
         return () => observer.disconnect();
       }, []);

       return [ref, isVisible] as const;
     }
     ```
- **Verify**: Scroll animations should still trigger identically.

---

### DEFECT-016: Inline styles in RSVPClient should move to CSS modules
- [x] **Fixed** — Added `.buttonRow`, `.responseDetails`, `.responseDivider`, `.responseDate`, `.errorText`, `.formButtonRow` to `rsvp.module.css`. Replaced all inline `style={{}}` in RSVPClient.
- **File**: `wedding-website/app/rsvp/[token]/RSVPClient.tsx`
- **Lines**: 34, 39, 43, 65, 70-75, 78, 83, 87, 205, 211, 217
- **Problem**: Heavy inline `style={{}}` usage makes styling hard to maintain.
- **Fix Steps**:
  1. In `rsvp.module.css`, add:
     ```css
     .buttonRow {
       display: flex;
       gap: 1rem;
       justify-content: center;
       align-items: center;
       margin-top: 1rem;
     }

     .buttonRow > * {
       flex: 1;
       margin: 0;
       text-align: center;
     }

     .responseDetails {
       text-align: center;
       margin-bottom: 2rem;
       color: var(--color-text-body);
     }

     .responseDivider {
       margin: 1.5rem 0;
       border-color: var(--color-silver-100);
       opacity: 0.5;
     }

     .responseDate {
       font-family: var(--font-heading);
       font-size: 1.25rem;
       color: var(--color-text-heading);
     }

     .errorText {
       color: red;
       font-size: 0.875rem;
       text-align: center;
     }

     .formButtonRow {
       display: flex;
       gap: 1rem;
       margin-top: 1rem;
       align-items: stretch;
     }
     ```
  2. Replace all inline `style={{}}` props in `RSVPClient.tsx` with the corresponding CSS module classes.
- **Verify**: Visual appearance should be identical before and after.

---

### DEFECT-017: Dashboard metric colors use inline hex values
- [x] **Fixed** — Added `.metricValueSuccess`, `.metricValueDanger`, `.metricValueWarning` to `dashboard.module.css`. Replaced inline styles.
- **File**: `wedding-website/app/admin/page.tsx`
- **Lines**: 48, 54, 60
- **Problem**: Hardcoded hex colors (`#10b981`, `#ef4444`, `#f59e0b`) bypass the design system.
- **Fix Steps**:
  1. In `globals.css`, add semantic color variables:
     ```css
     --color-success: #10b981;
     --color-danger: #ef4444;
     --color-warning: #f59e0b;
     ```
  2. In `dashboard.module.css`, add modifier classes:
     ```css
     .metricValueSuccess { color: var(--color-success); }
     .metricValueDanger { color: var(--color-danger); }
     .metricValueWarning { color: var(--color-warning); }
     ```
  3. Replace inline `style={{ color: '...' }}` with the corresponding CSS classes.
- **Verify**: Dashboard colors should look identical.

---

### DEFECT-018: Redundant `jsconfig.json` alongside `tsconfig.json`
- [x] **Fixed** — Deleted `jsconfig.json`.
- **File**: `wedding-website/jsconfig.json`
- **Problem**: TypeScript project should only have `tsconfig.json`. The `jsconfig.json` is redundant.
- **Fix Steps**:
  1. Delete `wedding-website/jsconfig.json`.
- **Verify**: `npm run build` succeeds. IDE path aliases still resolve.

---

### DEFECT-019: No `loading.tsx` or `error.tsx` for server components
- [x] **Fixed** — Created `app/admin/loading.tsx` (skeleton), `app/admin/error.tsx` (error boundary with retry), and `app/rsvp/[token]/loading.tsx` (card skeleton).
- **Files to create**:
  - `wedding-website/app/admin/loading.tsx`
  - `wedding-website/app/admin/error.tsx`
  - `wedding-website/app/rsvp/[token]/loading.tsx`
- **Problem**: Slow or failed Supabase queries show a blank screen or unstyled error text.
- **Fix Steps**:
  1. Create `app/admin/loading.tsx`:
     ```tsx
     import styles from './admin.module.css';

     export default function AdminLoading() {
       return (
         <div style={{ padding: '2rem', textAlign: 'center', color: '#6b7280' }}>
           <p>Loading...</p>
         </div>
       );
     }
     ```
  2. Create `app/admin/error.tsx`:
     ```tsx
     'use client';

     export default function AdminError({
       error,
       reset,
     }: {
       error: Error & { digest?: string };
       reset: () => void;
     }) {
       return (
         <div style={{ padding: '2rem', textAlign: 'center' }}>
           <h2>Something went wrong</h2>
           <p style={{ color: '#6b7280', margin: '1rem 0' }}>{error.message}</p>
           <button onClick={reset} style={{ padding: '0.5rem 1rem', cursor: 'pointer' }}>
             Try Again
           </button>
         </div>
       );
     }
     ```
  3. Create `app/rsvp/[token]/loading.tsx` with similar loading UI styled to match the RSVP card aesthetic.
- **Verify**: Temporarily add a `await new Promise(r => setTimeout(r, 3000))` to an admin page to see the loading state appear. Remove after confirming.

---

### DEFECT-020: Dual `package-lock.json` files
- [x] **Fixed** — Deleted the stale empty `package-lock.json` from the project root.
- **Files**:
  - `WeddingWebsite/package-lock.json` (root — likely stale)
  - `WeddingWebsite/wedding-website/package-lock.json` (project — correct)
- **Problem**: Next.js Turbopack warns about multiple lockfiles. The root one is likely accidental.
- **Fix Steps**:
  1. Check if `WeddingWebsite/package.json` exists at the root. If it does and it's not needed, delete both `package.json` and `package-lock.json` from the root.
  2. If a root `package.json` is intentionally used (monorepo), add `turbopack.root` to `next.config.mjs`:
     ```js
     const nextConfig = {
       turbopack: {
         root: '.', // or '../' depending on desired root
       },
     };
     ```
- **Verify**: `npm run dev` should start without the "multiple lockfiles" warning.

---

## Progress Summary

| Severity | Total | Fixed | Remaining |
|----------|-------|-------|-----------|
| 🔴 Critical | 4 | 4 | 0 |
| 🟠 High | 5 | 5 | 0 |
| 🟡 Medium | 5 | 5 | 0 |
| 🔵 Low | 6 | 6 | 0 |
| **Total** | **20** | **20** | **0** |

---

## Dependency Notes

Some defects have prerequisites:
- DEFECT-006 depends on DEFECT-005 (types must exist before removing `as any`)
- DEFECT-012 is covered by DEFECT-011 (same code change)
- DEFECT-010 requires a schema change (unique constraint) if database is deployed

Recommended execution order:
1. DEFECT-001 → 002 → 003 → 004 (Critical, in order)
2. DEFECT-005 → 006 (Types, then remove casts)
3. DEFECT-007 → 008 → 009 (High, independent)
4. DEFECT-010 → 011 (Medium, independent)
5. DEFECT-013 → 014 → 015 → 016 → 017 → 018 → 019 → 020 (Low, any order)
