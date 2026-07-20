# Supabase Setup Guide

Setting up your backend for the Wedding Website only takes a few minutes. Follow these steps exactly:

## 1. Create a Supabase Account and Project
1. Go to [supabase.com](https://supabase.com) and click **"Start your project"** in the top right.
2. Sign in using your GitHub account or email.
3. Click the green **"New Project"** button.
4. Select or create an Organization.
5. Give your project a name (e.g., "Wedding Website").
6. Create a strong database password (store it securely; you likely won't need to type it often).
7. Select a region closest to where most of your guests live (e.g., US East).
8. Click **"Create new project"**. 

*(Note: It usually takes about 1-2 minutes for Supabase to spin up your new database. You can grab your keys while it's loading).*

## 2. Get Your API Credentials
You need to link your Next.js code to this new database. **Do not use the quick "Get Connected" modal on the homepage.**

1. Look at the left-hand dark sidebar and click the **"Project Settings"** icon (it looks like a gear ⚙️ at the very bottom).
2. In the settings menu that appears, click on **"API"**.
3. Look for the **"Project URL"**. Copy this value.
4. Open the `.env.local` file in your `wedding-website` folder.
5. Paste the URL so it looks like this:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-unique-id.supabase.co
   ```
6. Below the URL in Supabase, you will see your "Project API keys". There are two you need:
   - The **`anon` / `public`** key. Copy this and paste it as `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Scroll down slightly to find the **`service_role` / `secret`** key. Copy this and paste it as `SUPABASE_SERVICE_ROLE_KEY`.

## 3. Run the Database Schema
Your app is now connected, but the database is empty. We need to create the tables.

1. Open the file `wedding-website/supabase/schema.sql` in your IDE and **copy all the text inside it**.
2. Go back to your Supabase Dashboard.
3. On the left sidebar, click on the **"SQL Editor"** icon (it looks like a little terminal window `>_`).
4. Click the **"+ New Query"** button.
5. **Paste** all the code you copied from `schema.sql` into that window.
6. Click the green **"Run"** button in the bottom right corner.
7. You should see a success message.

## 4. API Security Settings
While you are in Supabase, double-check your API security settings (under Project Settings -> API):
- ✅ **Enable Data API:** Keep this checked.
- 🔲 **Automatically expose new tables:** Uncheck this (for better security).
- 🔲 **Enable automatic RLS:** Leave this unchecked (we handle it manually in the SQL schema).

You are now fully connected!

## 5. Database Migrations (If Updating an Existing Database)

If your database was set up before the Phase 4.5 security audit, you need to run additional migration queries. See the **Database Migrations** section in `README.md` for the full SQL.

Key changes:
- **`UNIQUE` constraint on `wedding_info.section`** — Required for the admin Settings page to work (uses `upsert`).
- **`CHECK` constraint on `rsvp_status`** — Ensures only valid values (`pending`, `attending`, `declined`).
- **`increment_access_count` function** — Atomic counter for RSVP link visits.
- **Revoked `anon` write access** — Only authenticated users and service-role can modify data.
- **`tag` column** — Guest tagging for organization (e.g., "Bride Party", "Family").

### Tag Column Migration (Phase 5+)

If your `guests` table was created before the tag feature, run:

```sql
ALTER TABLE guests ADD COLUMN IF NOT EXISTS tag TEXT DEFAULT NULL;
```
