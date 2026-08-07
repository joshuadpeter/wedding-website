import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/utils/supabase/middleware';
import { clientIp, isRateLimited } from '@/lib/rate-limit';
import { GUEST_TOKEN_COOKIE, guestCookieOptions } from '@/lib/guest-session';

// Per-minute limits for ANONYMOUS traffic, keyed by `${prefix}:${ip}` — one
// budget per IP per route group, not per token. Signed-in admins are exempt
// (see below), which is what keeps bulk invite export working: it fetches two
// invite images per guest, all from one IP.
//
// The /rsvp/ allowance is deliberately generous because guests share public
// IPs — venue wifi, or a mobile carrier's CGNAT — so a whole table of people
// can look like a single client. The invite routes stay tighter: each hit
// renders a full-size PNG (Satori + remote fetch + QR), though abuse also
// requires a *valid* token, since unknown ones 404 cheaply.
const RATE_LIMITS: Array<{ prefix: string; limit: number }> = [
  { prefix: '/api/invite/', limit: 40 },
  { prefix: '/api/vendor-runsheet', limit: 40 },
  { prefix: '/rsvp/', limit: 200 },
  { prefix: '/vendor-rsvp/', limit: 200 },
];

/** Cheap check for "might be signed in" — avoids an auth round-trip for the
 *  anonymous flood we actually care about limiting. A forged cookie gets past
 *  this but still fails the real getUser() check below. */
function hasAuthCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some(c => c.name.startsWith('sb-'));
}

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const rule = RATE_LIMITS.find(r => pathname.startsWith(r.prefix));

  const tooManyRequests = () =>
    new Response('Too many requests. Please try again shortly.', {
      status: 429,
      headers: { 'Retry-After': '60' },
    });

  // Fast path: no auth cookie at all, so definitely anonymous. Limit without
  // paying for a session lookup — this is the traffic the limiter exists for.
  const hadAuthCookie = hasAuthCookie(request);
  if (rule && !hadAuthCookie) {
    const ip = clientIp(request.headers);
    if (isRateLimited(`${rule.prefix}:${ip}`, rule.limit)) return tooManyRequests();
  }

  // ── Guest recognition ────────────────────────────────────────────
  // Move an invite token out of the URL and into an httpOnly cookie, so a
  // guest's address bar never carries a working credential they might share.
  // The token isn't validated here — the page already looks it up, and an
  // unknown cookie simply doesn't recognise anyone.
  const tokenParam = request.nextUrl.searchParams.get('t');
  if (tokenParam) {
    const url = request.nextUrl.clone();
    url.searchParams.delete('t');
    const redirected = NextResponse.redirect(url);
    redirected.cookies.set(GUEST_TOKEN_COOKIE, tokenParam, guestCookieOptions);
    return redirected;
  }

  const { response, user } = await updateSession(request);

  // Had a cookie but it isn't a valid session — treat as anonymous so a forged
  // cookie can't be used to sidestep the limiter. Guarded on hadAuthCookie so
  // a plain anonymous request isn't counted twice by both checks.
  if (rule && hadAuthCookie && !user) {
    const ip = clientIp(request.headers);
    if (isRateLimited(`${rule.prefix}:${ip}`, rule.limit)) return tooManyRequests();
  }

  // Arriving via the QR / invite link. Remember them here too, so that once
  // they've responded, plain `/` still knows who they are.
  const rsvpToken = pathname.match(/^\/rsvp\/([^/]+)\/?$/)?.[1];
  if (rsvpToken) {
    response.cookies.set(GUEST_TOKEN_COOKIE, rsvpToken, guestCookieOptions);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * Feel free to modify this pattern to include more paths.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
