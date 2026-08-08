-- Wedding Website Supabase Schema
-- Paste this into the Supabase SQL Editor to initialize your database.

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==========================================
-- 1. Tables
-- ==========================================

-- Guests Table
CREATE TABLE public.guests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invite_token VARCHAR(64) UNIQUE NOT NULL,
    first_name VARCHAR NOT NULL,
    last_name VARCHAR NOT NULL,
    email VARCHAR,
    phone VARCHAR,
    party_name VARCHAR,
    party_size INT NOT NULL DEFAULT 1,
    rsvp_status VARCHAR NOT NULL DEFAULT 'pending', -- 'pending', 'attending', 'declined'
    attending_count INT DEFAULT 0,
    dietary_restrictions TEXT,
    message TEXT,
    table_assignment VARCHAR,
    invite_sent_at TIMESTAMP WITH TIME ZONE,
    rsvp_responded_at TIMESTAMP WITH TIME ZONE,
    token_expires_at TIMESTAMP WITH TIME ZONE,
    access_count INT DEFAULT 0,
    last_accessed_at TIMESTAMP WITH TIME ZONE,
    ceremony_invited BOOLEAN DEFAULT FALSE, -- FALSE = reception-only, TRUE = ceremony + reception
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Admin Users Table (Links to Supabase Auth)
CREATE TABLE public.admin_users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR NOT NULL,
    role VARCHAR NOT NULL DEFAULT 'planner', -- 'owner', 'planner'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Access Logs Table
CREATE TABLE public.access_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invite_token VARCHAR(64) REFERENCES public.guests(invite_token) ON DELETE CASCADE,
    ip_address VARCHAR NOT NULL, -- Hashed IP
    user_agent TEXT,
    accessed_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Wedding Info Table (For dynamic content management later)
CREATE TABLE public.wedding_info (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    section VARCHAR NOT NULL,
    title VARCHAR NOT NULL,
    content TEXT,
    sort_order INT DEFAULT 0,
    is_visible BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==========================================
-- 2. Row Level Security (RLS)
-- ==========================================

-- Enable RLS on all tables
ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wedding_info ENABLE ROW LEVEL SECURITY;

-- Create policies: Since only you (the planner) will ever have a Supabase Auth account,
-- we can safely grant all authenticated users full access without checking the admin_users table.
-- This fixes the infinite recursion issue and removes the need to manually sync auth.users.

CREATE POLICY "Authenticated users have full access to guests" 
ON public.guests FOR ALL 
TO authenticated 
USING (true);

CREATE POLICY "Authenticated users have full access to access_logs" 
ON public.access_logs FOR ALL 
TO authenticated 
USING (true);

CREATE POLICY "Authenticated users have full access to admin_users" 
ON public.admin_users FOR ALL 
TO authenticated 
USING (true);

CREATE POLICY "Authenticated users have full access to wedding_info" 
ON public.wedding_info FOR ALL 
TO authenticated 
USING (true);

-- Note: The Next.js app will use the SUPABASE_SERVICE_ROLE_KEY to interact with the database 
-- for token validation and RSVP submission, bypassing RLS. This is acceptable because the 
-- service role operations are securely wrapped in Next.js server actions / API routes.

-- ==========================================
-- 3. Grants and Permissions
-- ==========================================
-- Ensure all Supabase API roles have permission to access the schema.
-- IMPORTANT: The 'anon' role only gets SELECT on wedding_info (public content).
-- All other table access requires 'authenticated' (admin) or 'service_role' (server actions).
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT SELECT ON public.wedding_info TO anon;

-- Allow anon to read only visible wedding info (public landing page content)
CREATE POLICY "Public can read visible wedding_info"
ON public.wedding_info FOR SELECT
TO anon
USING (is_visible = true);

-- ==========================================
-- 4. Constraints
-- ==========================================

-- Ensure rsvp_status only accepts valid values (DEFECT-007)
ALTER TABLE public.guests
ADD CONSTRAINT valid_rsvp_status
CHECK (rsvp_status IN ('pending', 'attending', 'declined'));

-- Ensure wedding_info sections are unique (needed for upsert in settings)
ALTER TABLE public.wedding_info ADD CONSTRAINT unique_section UNIQUE (section);

-- ==========================================
-- 5. Functions
-- ==========================================

-- Atomic increment for access_count to avoid race conditions (DEFECT-004)
CREATE OR REPLACE FUNCTION increment_access_count(guest_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.guests
  SET access_count = COALESCE(access_count, 0) + 1,
      last_accessed_at = now()
  WHERE id = guest_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 6. Guest Members Table
-- ==========================================
-- Named members attached to a primary invite (party members).
-- Linked via guest_id FK with cascade delete.
-- dietary_restrictions is admin-only (not shown on RSVP form).
-- is_attending: NULL = not yet responded, TRUE = attending, FALSE = not attending.

CREATE TABLE public.guest_members (
    id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guest_id             UUID NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
    first_name           VARCHAR NOT NULL,
    last_name            VARCHAR,
    dietary_restrictions TEXT,
    is_attending         BOOLEAN DEFAULT NULL,
    -- TRUE when the guest typed this person in themselves on the RSVP form,
    -- rather than the couple naming them up front. Decides whether the name
    -- stays editable when they come back to change their response.
    added_by_guest       BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order           INT DEFAULT 0,
    created_at           TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.guest_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users have full access to guest_members"
ON public.guest_members FOR ALL
TO authenticated
USING (true);

GRANT ALL ON public.guest_members TO authenticated, service_role;

-- ==========================================
-- 7. Guest Members — Soft Delete Support
-- ==========================================
-- Run this migration if the guest_members table already exists.
-- If creating fresh, the column is included above.
ALTER TABLE public.guest_members ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

-- ==========================================
-- 8. Guests — Printed Invite Flag
-- ==========================================
-- Identifies guests who will receive a physical 5x7 printed invite.
ALTER TABLE public.guests ADD COLUMN IF NOT EXISTS printed_invite BOOLEAN DEFAULT FALSE;

-- ==========================================
-- 9. Guests — Tag Column
-- ==========================================
-- Free-form tag for organizing guests (e.g. "Bride Party", "Family", "Friend").
ALTER TABLE public.guests ADD COLUMN IF NOT EXISTS tag TEXT DEFAULT NULL;

-- ==========================================
-- 10. Vendors Table (Phase 7)
-- ==========================================
-- Separate from guests — tracks vendors, their staff headcounts, and day-of logistics.
-- Each vendor gets a unique invite_token for their RSVP form (/vendor-rsvp/[token]).

CREATE TABLE public.vendors (
    id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invite_token         VARCHAR(64) UNIQUE NOT NULL,
    company_name         VARCHAR NOT NULL,
    contact_name         VARCHAR NOT NULL,
    role                 VARCHAR NOT NULL,
    email                VARCHAR,
    phone                VARCHAR,
    staff_attending      INT NOT NULL DEFAULT 0,
    meals_needed         INT NOT NULL DEFAULT 0,
    dietary_restrictions TEXT,
    arrival_time         VARCHAR,
    notes                TEXT,
    field_overrides      JSONB DEFAULT NULL,
    rsvp_responded       BOOLEAN DEFAULT FALSE,
    rsvp_responded_at    TIMESTAMP WITH TIME ZONE,
    created_at           TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users have full access to vendors"
ON public.vendors FOR ALL
TO authenticated
USING (true);

GRANT ALL ON public.vendors TO authenticated, service_role;

-- ==========================================
-- 11. Indexes
-- ==========================================
-- Idempotent — safe to run against an existing database as a migration.
-- Primary keys and UNIQUE columns (guests.invite_token, vendors.invite_token)
-- are already indexed implicitly; these cover the remaining hot lookup paths.

-- Joined on every RSVP page load and the admin guest list (guests → guest_members).
CREATE INDEX IF NOT EXISTS idx_guest_members_guest_id ON public.guest_members (guest_id);

-- Common admin filters / analytics on the guest list.
CREATE INDEX IF NOT EXISTS idx_guests_rsvp_status ON public.guests (rsvp_status);
CREATE INDEX IF NOT EXISTS idx_guests_is_active ON public.guests (is_active);

-- ==========================================
-- 12. Seating (Phase 8)
-- ==========================================
-- Per-person table assignments. A "person" is either a primary guest OR a named
-- party member. Idempotent — safe to run as a migration on an existing database.

CREATE TABLE IF NOT EXISTS public.seating_tables (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name        VARCHAR NOT NULL,
    capacity    INT NOT NULL DEFAULT 8,
    sort_order  INT DEFAULT 0,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.seat_assignments (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    table_id        UUID NOT NULL REFERENCES public.seating_tables(id) ON DELETE CASCADE,
    guest_id        UUID REFERENCES public.guests(id) ON DELETE CASCADE,
    guest_member_id UUID REFERENCES public.guest_members(id) ON DELETE CASCADE,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    -- Exactly one of guest_id / guest_member_id must be set (polymorphic assignee).
    CONSTRAINT one_assignee CHECK (
        (guest_id IS NOT NULL AND guest_member_id IS NULL) OR
        (guest_id IS NULL AND guest_member_id IS NOT NULL)
    )
);

-- Each person can be seated at most once (partial unique indexes).
CREATE UNIQUE INDEX IF NOT EXISTS uniq_seat_guest  ON public.seat_assignments (guest_id)        WHERE guest_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_seat_member ON public.seat_assignments (guest_member_id) WHERE guest_member_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_seat_table ON public.seat_assignments (table_id);

ALTER TABLE public.seating_tables   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seat_assignments ENABLE ROW LEVEL SECURITY;

-- Admin-only. The public seat finder reads via the service-role client server-side,
-- so there is intentionally no anon policy here (matches the guest/vendor model).
DROP POLICY IF EXISTS "Authenticated full access to seating_tables"   ON public.seating_tables;
DROP POLICY IF EXISTS "Authenticated full access to seat_assignments" ON public.seat_assignments;
CREATE POLICY "Authenticated full access to seating_tables"   ON public.seating_tables   FOR ALL TO authenticated USING (true);
CREATE POLICY "Authenticated full access to seat_assignments" ON public.seat_assignments FOR ALL TO authenticated USING (true);

GRANT ALL ON public.seating_tables   TO authenticated, service_role;
GRANT ALL ON public.seat_assignments TO authenticated, service_role;

-- ==========================================
-- 13. Guests — Ceremony Attendance (Phase 9)
-- ==========================================
-- Whether a ceremony-invited party is actually attending the ceremony, or is
-- coming to the reception only. Idempotent — safe to run as a migration.
--   NULL  = not asked / no response yet (also: guests never invited to the ceremony)
--   TRUE  = attending the ceremony
--   FALSE = reception only
ALTER TABLE public.guests ADD COLUMN IF NOT EXISTS attending_ceremony BOOLEAN;


-- ==========================================
-- 14. Guest Members — Guest-entered Names (Phase 10)
-- ==========================================
-- A guest given an unnamed party slot ("Guest 3") types a name on the RSVP
-- form. Without this flag, that person comes back on a later edit looking
-- exactly like someone the couple had named, so the guest could not correct
-- their own typo — and letting them edit *every* member instead would mean a
-- token holder could rename people the couple had entered.
--
-- Defaults FALSE, so anything already in the table is treated as couple-named
-- and stays read-only. Idempotent — safe to run as a migration.
ALTER TABLE public.guest_members
  ADD COLUMN IF NOT EXISTS added_by_guest BOOLEAN NOT NULL DEFAULT FALSE;
