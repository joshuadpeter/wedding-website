/**
 * Guest recognition cookie.
 *
 * The invite token used to travel in the URL (`/?t=<token>`), which meant a
 * guest's address bar held a working credential — copy-pasting "the website
 * link" to someone else handed them the full event details. The token now
 * moves into an httpOnly cookie on first arrival and is stripped from the URL,
 * so there is nothing sensitive left to share by accident.
 *
 * This does NOT stop deliberate sharing: the token itself is the credential,
 * so forwarding an original invite link is still equivalent to forwarding the
 * invitation. It removes the accidental path, which is the likely one.
 *
 * httpOnly also keeps the token out of reach of any client-side script.
 */
export const GUEST_TOKEN_COOKIE = 'wedding_guest';

/** ~6 months — comfortably past the wedding, then it lapses on its own. */
const MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

export const guestCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: MAX_AGE_SECONDS,
};
