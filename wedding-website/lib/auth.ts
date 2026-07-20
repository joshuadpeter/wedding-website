import { createClient } from '@/utils/supabase/server';

/**
 * Verifies the current user is authenticated.
 * Throws if no valid session exists.
 *
 * Returns the authenticated Supabase client (session-scoped, respects RLS)
 * and the user object.
 *
 * Usage:
 *   const { supabase, user } = await requireAuth();
 */
export async function requireAuth() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('Unauthorized: You must be logged in to perform this action.');
  }

  return { supabase, user };
}
