import { describe, it, expect } from 'vitest';
import { isRateLimited, clientIp } from '@/lib/rate-limit';

describe('isRateLimited', () => {
  it('allows up to the limit, then blocks within the window', () => {
    const key = 'test-key-a'; // unique key so module state doesn't bleed between tests
    const limit = 3;
    expect(isRateLimited(key, limit)).toBe(false); // 1
    expect(isRateLimited(key, limit)).toBe(false); // 2
    expect(isRateLimited(key, limit)).toBe(false); // 3
    expect(isRateLimited(key, limit)).toBe(true);  // 4 — over the limit
    expect(isRateLimited(key, limit)).toBe(true);  // 5
  });

  it('tracks distinct keys independently', () => {
    expect(isRateLimited('test-key-b', 1)).toBe(false);
    expect(isRateLimited('test-key-c', 1)).toBe(false); // different key, own bucket
    expect(isRateLimited('test-key-b', 1)).toBe(true);  // second hit on b
  });
});

describe('clientIp', () => {
  it('takes the first hop from x-forwarded-for', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '203.0.113.5, 70.41.3.18' }))).toBe('203.0.113.5');
  });
  it('falls back to x-real-ip', () => {
    expect(clientIp(new Headers({ 'x-real-ip': '198.51.100.7' }))).toBe('198.51.100.7');
  });
  it('returns "unknown" when no client IP header is present', () => {
    expect(clientIp(new Headers())).toBe('unknown');
  });
});
