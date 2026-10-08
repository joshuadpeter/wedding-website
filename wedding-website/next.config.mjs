const isDev = process.env.NODE_ENV === 'development';

// Content-Security-Policy tuned to this app's actual external surfaces:
// - Supabase: storage images + REST/auth calls from the browser client
// - Google Fonts: stylesheets via CSS @import, font files from gstatic
// - Google Maps: the venue embed <iframe>
// 'unsafe-inline'/'unsafe-eval' concessions: Next.js injects inline scripts for
// hydration, and dev mode requires eval for HMR.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  // Dev also allows the local Supabase stack's storage (http://127.0.0.1:54321).
  `img-src 'self' data: blob: https://*.supabase.co${isDev ? ' http://127.0.0.1:54321' : ''}`,
  "connect-src 'self' https://*.supabase.co",
  "frame-src https://www.google.com https://maps.google.com https://google.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        port: '',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
