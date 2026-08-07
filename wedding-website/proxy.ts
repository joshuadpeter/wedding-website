import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/utils/supabase/middleware';
import { clientIp, isRateLimited } from '@/lib/rate-limit';
import { GUEST_TOKEN_COOKIE, guestCookieOptions } from '@/lib/guest-session';

// Per-IP request limits per minute for public, unauthenticated surfaces.
// The invite routes render full-size PNGs (Satori + remote fetch + QR) per hit,
// so they get a tighter cap than page/form traffic.
const RATE_LIMITS: Array<{ prefix: string; limit: number }> = [
  { prefix: '/api/invite/', limit: 20 },
  { prefix: '/api/vendor-runsheet', limit: 20 },
  { prefix: '/rsvp/', limit: 60 },
  { prefix: '/vendor-rsvp/', limit: 60 },
];

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const rule = RATE_LIMITS.find(r => pathname.startsWith(r.prefix));
  if (rule) {
    const ip = clientIp(request.headers);
    if (isRateLimited(`${rule.prefix}:${ip}`, rule.limit)) {
      return new Response('Too many requests. Please try again shortly.', {
        status: 429,
        headers: { 'Retry-After': '60' },
      });
    }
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

  const response = await updateSession(request);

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
