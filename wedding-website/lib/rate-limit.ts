/**
 * Lightweight in-memory sliding-window rate limiter for public endpoints.
 *
 * Per-instance only (each serverless/edge instance keeps its own counters), so
 * this is burst mitigation rather than a global quota — enough to stop a single
 * client from hammering the expensive image-generation routes or spamming RSVP
 * submissions. For a hard global limit, add a Vercel WAF rule on top.
 */

type Window = { count: number; start: number };

const WINDOW_MS = 60_000;
const MAX_TRACKED_IPS = 10_000;

const buckets = new Map<string, Window>();

export function isRateLimited(key: string, limit: number): boolean {
  const now = Date.now();

  // Opportunistic cleanup so the map can't grow unbounded under churn
  if (buckets.size > MAX_TRACKED_IPS) {
    for (const [k, w] of buckets) {
      if (now - w.start > WINDOW_MS) buckets.delete(k);
    }
    // Still oversized after evicting stale windows → drop everything (fail open)
    if (buckets.size > MAX_TRACKED_IPS) buckets.clear();
  }

  const bucket = buckets.get(key);
  if (!bucket || now - bucket.start > WINDOW_MS) {
    buckets.set(key, { count: 1, start: now });
    return false;
  }

  bucket.count += 1;
  return bucket.count > limit;
}

export function clientIp(headers: Headers): string {
  // Vercel sets x-forwarded-for; take the first (client) hop
  const fwd = headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return headers.get('x-real-ip') || 'unknown';
}
