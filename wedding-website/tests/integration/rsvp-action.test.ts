import { describe, it, expect, beforeAll, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

/**
 * Access-control guards inside the RSVP submit action (Phase 7.5 audit).
 *
 * These have to be tested by calling the server action directly, NOT through
 * the browser: React serialises server-action payloads from its own controlled
 * state, so editing a hidden input in devtools never reaches the server. A real
 * attacker would craft the request instead — which is what these do.
 *
 * That matters because the action runs under the service role with RLS
 * bypassed, so its own checks are the only thing protecting other guests' rows.
 *
 * Gated on the local Supabase stack (`npm run db:start`); skips cleanly
 * otherwise so a plain `npm test` stays green.
 */

const LOCAL_URL = 'http://127.0.0.1:54321';
const LOCAL_SERVICE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

// The action calls revalidatePath, which needs a request scope we don't have.
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
// lib/supabase.ts guards against client bundling; harmless in a Node test.
vi.mock('server-only', () => ({}));

const db = createClient(LOCAL_URL, LOCAL_SERVICE_KEY, { auth: { persistSession: false } });

let available = false;
let submitRSVP: typeof import('@/app/rsvp/[token]/actions').submitRSVP;

beforeAll(async () => {
  try {
    const res = await fetch(`${LOCAL_URL}/rest/v1/`, { headers: { apikey: LOCAL_SERVICE_KEY } });
    available = res.ok;
  } catch { available = false; }
  if (!available) return;

  process.env.NEXT_PUBLIC_SUPABASE_URL = LOCAL_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = LOCAL_SERVICE_KEY;
  ({ submitRSVP } = await import('@/app/rsvp/[token]/actions'));
});

async function seedGuest(partySize: number, memberNames: string[] = []) {
  const token = randomUUID();
  const { data: guest, error } = await db
    .from('guests')
    .insert({
      invite_token: token,
      first_name: 'Action',
      last_name: `Guest-${token.slice(0, 8)}`,
      party_size: partySize,
      ceremony_invited: true,
      rsvp_status: 'pending',
      is_active: true,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);

  const memberIds: string[] = [];
  for (const [i, name] of memberNames.entries()) {
    const { data: m } = await db
      .from('guest_members')
      .insert({ guest_id: guest.id, first_name: name, sort_order: i, is_active: true })
      .select('id').single();
    if (m) memberIds.push(m.id);
  }
  return { token, id: guest.id as string, memberIds };
}

function rsvpForm(token: string, members: unknown[], status = 'attending') {
  const fd = new FormData();
  fd.set('token', token);
  fd.set('rsvpStatus', status);
  fd.set('membersData', JSON.stringify(members));
  return fd;
}

const cleanup = async (...ids: string[]) => {
  for (const id of ids) await db.from('guests').delete().eq('id', id);
};

describe('submitRSVP access control', () => {
  it('IDOR: cannot flip attendance on a member belonging to another guest', async (ctx) => {
    if (!available) return ctx.skip();
    const victim = await seedGuest(2, ['Victim Member']);
    const attacker = await seedGuest(2, ['Own Member']);
    try {
      // Craft a payload referencing the VICTIM's member id.
      await submitRSVP(null, rsvpForm(attacker.token, [
        { id: victim.memberIds[0], firstName: 'Victim Member', lastName: '', isAttending: true },
      ]));

      // The update is scoped by guest_id, so the victim's row is untouched.
      const { data } = await db
        .from('guest_members')
        .select('is_attending, guest_id')
        .eq('id', victim.memberIds[0])
        .single();
      expect(data?.is_attending).toBeNull();
      expect(data?.guest_id).toBe(victim.id);
    } finally {
      await cleanup(victim.id, attacker.id);
    }
  });

  it('cannot rename a member the couple entered, even with a crafted payload', async (ctx) => {
    if (!available) return ctx.skip();
    // The UI only offers a name field for the guest's own entries, but the
    // payload is client-controlled, so the rule has to hold server-side.
    const { token, id, memberIds } = await seedGuest(2, ['Couple Named']);
    try {
      await submitRSVP(null, rsvpForm(token, [
        { id: memberIds[0], firstName: 'Renamed By Guest', lastName: 'Hacked', isAttending: true },
      ]));

      const { data } = await db
        .from('guest_members')
        .select('first_name, last_name, is_attending')
        .eq('id', memberIds[0])
        .single();
      // Attendance is theirs to set; the name is not.
      expect(data?.first_name).toBe('Couple Named');
      expect(data?.last_name).toBeNull();
      expect(data?.is_attending).toBe(true);
    } finally {
      await cleanup(id);
    }
  });

  it('lets a guest correct a name they entered themselves', async (ctx) => {
    if (!available) return ctx.skip();
    const { token, id } = await seedGuest(2);
    try {
      // First response names the blank slot; added_by_guest is set on insert.
      await submitRSVP(null, rsvpForm(token, [
        { firstName: 'Grce', lastName: 'Hoppr', isAttending: true },
      ]));
      const { data: created } = await db
        .from('guest_members').select('id, added_by_guest').eq('guest_id', id).single();
      expect(created?.added_by_guest).toBe(true);

      // Coming back and fixing the typo is allowed.
      await submitRSVP(null, rsvpForm(token, [
        { id: created!.id, firstName: 'Grace', lastName: 'Hopper', isAttending: true },
      ]));
      const { data } = await db
        .from('guest_members').select('first_name, last_name').eq('id', created!.id).single();
      expect(data).toEqual({ first_name: 'Grace', last_name: 'Hopper' });
    } finally {
      await cleanup(id);
    }
  });

  it('caps attending_count at party_size however many members are claimed', async (ctx) => {
    if (!available) return ctx.skip();
    const { token, id } = await seedGuest(2);
    try {
      await submitRSVP(null, rsvpForm(token, Array.from({ length: 8 }, (_, i) => ({
        firstName: `Extra${i}`, lastName: '', isAttending: true,
      }))));

      const { data } = await db
        .from('guests').select('attending_count, party_size').eq('id', id).single();
      expect(data?.attending_count).toBe(2);
      expect(data?.attending_count).toBeLessThanOrEqual(data!.party_size);
    } finally {
      await cleanup(id);
    }
  });

  it('does not create member rows beyond the party allowance', async (ctx) => {
    if (!available) return ctx.skip();
    const { token, id } = await seedGuest(2);
    try {
      // Two submissions with fresh names must not accumulate rows.
      await submitRSVP(null, rsvpForm(token, [
        { firstName: 'First', lastName: '', isAttending: true },
      ]));
      await submitRSVP(null, rsvpForm(token, [
        { firstName: 'Second', lastName: '', isAttending: true },
      ]));

      const { data: members } = await db
        .from('guest_members').select('id').eq('guest_id', id).eq('is_active', true);
      expect(members!.length).toBeLessThanOrEqual(1); // party_size - 1
    } finally {
      await cleanup(id);
    }
  });

  it('a deactivated invite cannot submit', async (ctx) => {
    if (!available) return ctx.skip();
    const { token, id } = await seedGuest(1);
    try {
      await db.from('guests').update({ is_active: false }).eq('id', id);
      const res = await submitRSVP(null, rsvpForm(token, []));
      expect(res?.success).toBe(false);

      const { data } = await db.from('guests').select('rsvp_status').eq('id', id).single();
      expect(data?.rsvp_status).toBe('pending');
    } finally {
      await cleanup(id);
    }
  });
});
