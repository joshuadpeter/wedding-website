-- ============================================================
-- Wedding Website — Supabase health check (READ-ONLY)
-- ============================================================
-- Paste into the Supabase SQL Editor and run. It changes nothing.
-- Every row should read PASS ✅. Any FAIL ❌ tells you exactly what to fix.
--
-- Safe to run anytime. Covers tables, RLS, the security posture, indexes,
-- migration columns, constraints, the access-count function, storage, and
-- the Phase 8 seating tables.
-- ============================================================

with checks as (

  -- 1. Core tables
  select 1 as seq, 'Tables: all 6 core tables exist' as check_name,
    (select count(*) from information_schema.tables
       where table_schema = 'public'
         and table_name in ('guests','guest_members','vendors','admin_users','wedding_info','access_logs')) = 6 as ok,
    '6 tables' as expected

  union all  -- 2. RLS enabled everywhere
  select 2, 'RLS enabled on all core tables',
    (select coalesce(bool_and(rowsecurity), false) from pg_tables
       where schemaname = 'public'
         and tablename in ('guests','guest_members','vendors','admin_users','wedding_info','access_logs')),
    'all true'

  union all  -- 3. SECURITY: sensitive tables must have NO anon access
  select 3, 'SECURITY: no anon policy on guests/guest_members/vendors/access_logs',
    not exists (select 1 from pg_policies
       where schemaname = 'public'
         and tablename in ('guests','guest_members','vendors','access_logs')
         and 'anon' = any(roles)),
    'no rows'

  union all  -- 4. SECURITY: the one allowed anon policy (public site content)
  select 4, 'wedding_info public-read policy present (anon SELECT)',
    exists (select 1 from pg_policies
       where schemaname = 'public' and tablename = 'wedding_info'
         and 'anon' = any(roles) and cmd = 'SELECT'),
    '1 policy'

  union all  -- 5. Phase 7.5 indexes
  select 5, 'Phase 7.5 indexes exist',
    (select count(*) from pg_indexes
       where schemaname = 'public'
         and indexname in ('idx_guest_members_guest_id','idx_guests_rsvp_status','idx_guests_is_active')) = 3,
    '3 indexes'

  union all  -- 6. guest_members migration columns
  select 6, 'guest_members has is_active + sort_order',
    (select count(*) from information_schema.columns
       where table_schema = 'public' and table_name = 'guest_members'
         and column_name in ('is_active','sort_order')) = 2,
    '2 columns'

  union all  -- 7. guests migration columns
  select 7, 'guests has is_active, tag, printed_invite, ceremony_invited, attending_ceremony',
    (select count(*) from information_schema.columns
       where table_schema = 'public' and table_name = 'guests'
         and column_name in ('is_active','tag','printed_invite','ceremony_invited','attending_ceremony')) = 5,
    '5 columns'

  union all  -- 8. vendors columns the app reads/writes
  select 8, 'vendors has invite_token, staff_attending, meals_needed, field_overrides, rsvp_responded',
    (select count(*) from information_schema.columns
       where table_schema = 'public' and table_name = 'vendors'
         and column_name in ('invite_token','staff_attending','meals_needed','field_overrides','rsvp_responded')) = 5,
    '5 columns'

  union all  -- 9. unique invite_token on guests + vendors
  select 9, 'invite_token is UNIQUE on guests + vendors',
    (select count(distinct tc.table_name) from information_schema.table_constraints tc
       join information_schema.constraint_column_usage ccu on tc.constraint_name = ccu.constraint_name
       where tc.table_schema = 'public' and tc.constraint_type = 'UNIQUE'
         and tc.table_name in ('guests','vendors') and ccu.column_name = 'invite_token') = 2,
    'both unique'

  union all  -- 10. unique wedding_info.section (needed for settings upsert)
  select 10, 'wedding_info.section is UNIQUE (upsert key)',
    exists (select 1 from information_schema.table_constraints tc
       join information_schema.constraint_column_usage ccu on tc.constraint_name = ccu.constraint_name
       where tc.table_schema = 'public' and tc.table_name = 'wedding_info'
         and tc.constraint_type = 'UNIQUE' and ccu.column_name = 'section'),
    'unique'

  union all  -- 11. rsvp_status CHECK constraint
  select 11, 'guests.rsvp_status CHECK constraint',
    exists (select 1 from pg_constraint c
       join pg_class t on c.conrelid = t.oid
       join pg_namespace n on t.relnamespace = n.oid
       where n.nspname = 'public' and t.relname = 'guests' and c.contype = 'c'
         and pg_get_constraintdef(c.oid) ilike '%rsvp_status%'),
    'present'

  union all  -- 12. atomic access-count function
  select 12, 'increment_access_count() function exists',
    exists (select 1 from pg_proc p join pg_namespace n on p.pronamespace = n.oid
       where n.nspname = 'public' and p.proname = 'increment_access_count'),
    'present'

  union all  -- 13. storage bucket
  select 13, 'storage bucket "wedding-photos" exists and is public',
    exists (select 1 from storage.buckets where id = 'wedding-photos' and public = true),
    'public bucket'

  union all  -- 14. service_role can reach the tables the server flows read/write
  select 14, 'service_role has table access to guests/vendors/guest_members',
    (select count(distinct table_name) from information_schema.role_table_grants
       where table_schema = 'public' and grantee = 'service_role' and privilege_type = 'SELECT'
         and table_name in ('guests','vendors','guest_members')) = 3,
    'all 3 granted'

  union all  -- 15. Phase 8 seating tables exist
  select 15, 'Seating: seating_tables + seat_assignments exist',
    (select count(*) from information_schema.tables
       where table_schema = 'public'
         and table_name in ('seating_tables','seat_assignments')) = 2,
    'both exist'

  union all  -- 16. RLS enabled on the seating tables
  select 16, 'RLS enabled on seating_tables + seat_assignments',
    (select coalesce(bool_and(rowsecurity), false) from pg_tables
       where schemaname = 'public'
         and tablename in ('seating_tables','seat_assignments')),
    'all true'

  union all  -- 17. SECURITY: seating tables must have NO anon access
  select 17, 'SECURITY: no anon policy on seating_tables/seat_assignments',
    not exists (select 1 from pg_policies
       where schemaname = 'public'
         and tablename in ('seating_tables','seat_assignments')
         and 'anon' = any(roles)),
    'no rows'

  union all  -- 18. one_assignee CHECK + partial-unique indexes prevent double-seating
  select 18, 'seat_assignments: one_assignee CHECK + uniq guest/member indexes',
    exists (select 1 from pg_constraint c
       join pg_class t on c.conrelid = t.oid
       join pg_namespace n on t.relnamespace = n.oid
       where n.nspname = 'public' and t.relname = 'seat_assignments'
         and c.contype = 'c' and c.conname = 'one_assignee')
    and (select count(*) from pg_indexes
       where schemaname = 'public'
         and indexname in ('uniq_seat_guest','uniq_seat_member','idx_seat_table')) = 3,
    'check + 3 indexes'

  union all  -- 19. service_role can reach the seating tables (public finder reads via it)
  select 19, 'service_role has table access to seating_tables + seat_assignments',
    (select count(distinct table_name) from information_schema.role_table_grants
       where table_schema = 'public' and grantee = 'service_role' and privilege_type = 'SELECT'
         and table_name in ('seating_tables','seat_assignments')) = 2,
    'both granted'
)
select
  seq as "#",
  check_name as "Check",
  case when ok then 'PASS ✅' else 'FAIL ❌' end as "Result",
  expected as "Expected"
from checks
order by seq;
