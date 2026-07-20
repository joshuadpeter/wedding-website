import 'server-only'; // Build-time guard: prevents client-side import
import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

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

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error(
    'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Check .env.local'
  );
}

export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseServiceKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);
