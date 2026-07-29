import { describe, it, expect } from 'vitest';
import { safeHttpsUrl, safeMapEmbedUrl } from '@/lib/safe-url';

describe('safeHttpsUrl', () => {
  it('passes https URLs through', () => {
    expect(safeHttpsUrl('https://paypal.me/couple')).toBe('https://paypal.me/couple');
  });

  it('rejects non-https schemes (the XSS-adjacent ones)', () => {
    expect(safeHttpsUrl('http://example.com')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('data:text/html,<script>1</script>')).toBe('');
  });

  it('rejects malformed / empty / nullish input', () => {
    expect(safeHttpsUrl('not a url')).toBe('');
    expect(safeHttpsUrl('')).toBe('');
    expect(safeHttpsUrl(undefined)).toBe('');
    expect(safeHttpsUrl(null)).toBe('');
  });
});

describe('safeMapEmbedUrl', () => {
  it('passes Google Maps embed hosts', () => {
    const url = 'https://www.google.com/maps/embed?pb=abc';
    expect(safeMapEmbedUrl(url)).toBe(url);
    expect(safeMapEmbedUrl('https://maps.google.com/maps?q=x')).toBe('https://maps.google.com/maps?q=x');
  });

  it('rejects non-Google hosts even over https', () => {
    expect(safeMapEmbedUrl('https://evil.example.com/maps/embed')).toBe('');
  });

  it('rejects non-https and malformed input', () => {
    expect(safeMapEmbedUrl('http://www.google.com/maps/embed')).toBe('');
    expect(safeMapEmbedUrl('javascript:alert(1)')).toBe('');
    expect(safeMapEmbedUrl(undefined)).toBe('');
  });
});
