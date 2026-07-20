# Joshua & Sasha — Wedding Website

This repository contains the source code for the wedding website and RSVP system. It is built using **Next.js 16 (App Router)** with **TypeScript**, and uses **Supabase** as the backend database.

---

## 🛠 Prerequisites
Before running the project locally, ensure you have the following installed on your machine:
- **Node.js** (v18 or higher recommended)
- **npm** (comes with Node.js)
- **A Supabase project** (see [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for step-by-step instructions)

---

## 🚀 How to Run the Project Locally

### 1. Navigate to the project
```bash
cd wedding-website
```

### 2. Install Dependencies (First Time Only)
```bash
npm install
```

### 3. Configure Environment Variables
Copy the example env file and fill in your Supabase credentials:
```bash
cp .env.example .env.local
```
Then edit `.env.local` and add your:
- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase anon/public key
- `SUPABASE_SERVICE_ROLE_KEY` — Your Supabase service role key (keep secret!)

### 4. Set Up the Database
Run the full schema against your Supabase database:
1. Open `wedding-website/supabase/schema.sql`
2. Copy all the SQL
3. Go to your Supabase Dashboard → SQL Editor → New Query
4. Paste and click **Run**

> **Important:** If you already ran an older version of the schema, you need to also run the migration queries (see [Database Migrations](#-database-migrations) below).

### 5. Start the Development Server
```bash
npm run dev
```
The site will be available at [http://localhost:3000](http://localhost:3000)

---

## 🛑 How to Stop the Server

1. Go to the terminal where the server is running
2. Press **`Ctrl + C`**

---

## 🔧 Troubleshooting

### Turbopack Cache Corruption
If you see `ChunkLoadError` or `MODULE_NOT_FOUND` errors after making many file changes, the Turbopack dev cache has gone stale. Fix it by:
```bash
rm -rf .next
npm run dev
```

### Settings Page Not Updating the Website
The Settings page uses `upsert` which requires a `UNIQUE` constraint on `wedding_info.section`. If this constraint doesn't exist in your database yet, settings will save successfully but won't actually persist. Run the migration SQL below.

---

## 🗄 Database Migrations

If your database was created before the Phase 4.5 security audit, run these queries in the **Supabase SQL Editor**:

```sql
-- 1. Add CHECK constraint for rsvp_status
ALTER TABLE public.guests
ADD CONSTRAINT valid_rsvp_status
CHECK (rsvp_status IN ('pending', 'attending', 'declined'));

-- 2. Add UNIQUE constraint on wedding_info.section (required for settings upsert)
ALTER TABLE public.wedding_info ADD CONSTRAINT unique_section UNIQUE (section);

-- 3. Add atomic access count function
CREATE OR REPLACE FUNCTION increment_access_count(guest_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.guests
  SET access_count = COALESCE(access_count, 0) + 1,
      last_accessed_at = now()
  WHERE id = guest_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Lock down anon access (IMPORTANT for security)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT ON public.wedding_info TO anon;

-- 5. Add anon read policy for wedding_info
CREATE POLICY "Public can read visible wedding_info"
ON public.wedding_info FOR SELECT
TO anon
USING (is_visible = true);
```

---

## 📁 Project Structure

```
wedding-website/
├── app/                    # Next.js App Router pages
│   ├── page.tsx            # Landing page (server component)
│   ├── LandingClient.tsx   # Landing page (client component)
│   ├── admin/              # Admin dashboard (protected)
│   │   ├── page.tsx        # Dashboard metrics
│   │   ├── guests/         # Guest management
│   │   ├── settings/       # Website content settings
│   │   ├── loading.tsx     # Loading skeleton
│   │   └── error.tsx       # Error boundary
│   ├── rsvp/[token]/       # RSVP page (dynamic route)
│   │   ├── page.tsx        # Token validation + data fetch
│   │   ├── RSVPClient.tsx  # RSVP form (client component)
│   │   ├── actions.ts      # RSVP server action
│   │   └── not-found.tsx   # Styled "Invitation Not Found"
│   └── login/              # Admin login
├── lib/
│   ├── auth.ts             # requireAuth() helper
│   ├── supabase.ts         # Service-role client (server-only)
│   └── database.types.ts   # TypeScript types for Supabase
├── utils/supabase/
│   ├── server.ts           # Session-based client
│   ├── client.ts           # Browser client
│   └── middleware.ts       # Auth middleware
└── supabase/
    └── schema.sql          # Full database schema
```

---

## ⚙️ Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Supabase anon/public API key |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Supabase service role key (server-only, never exposed to browser) |

---

## 🏗 How to Build for Production

```bash
# Build the production bundle
npm run build

# Start the production server
npm run start
```
Press `Ctrl + C` to stop the production server.

---

## 📄 Documentation

| Document | Purpose |
|----------|---------|
| [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) | Step-by-step database setup |
| [task.md](./task.md) | Task tracker with all completed and outstanding work |
| [claude_fixes.md](./claude_fixes.md) | Defect remediation log (20/20 fixed) |
| [implementation_plan.md](./implementation_plan.md) | Full architecture and feature plan |
| [security_rules.md](./security_rules.md) | Security policies and guidelines |
