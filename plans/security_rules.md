# 🔒 Wedding Website — Security Rules & Guidelines

> These rules govern the development and operation of the wedding website.  
> Treat every rule as **mandatory** unless explicitly marked as *optional*.

---

## 1. Authentication & Authorization

| # | Rule | Rationale |
|:--|:-----|:----------|
| 1.1 | Admin login **must** use Supabase Auth with email/password — no magic links or social login for admin accounts. | Limits attack surface; magic links can be forwarded. |
| 1.2 | Admin sessions **must** use HTTP-only, Secure, SameSite=Strict cookies. Never store auth tokens in `localStorage` or `sessionStorage`. | Prevents XSS-based session theft. |
| 1.3 | Admin sessions **must** expire after 24 hours of inactivity. Active sessions timeout after 7 days max. | Limits window of exposure from forgotten sessions. |
| 1.4 | All admin routes (`/admin/*`) **must** validate the session server-side in the layout/middleware before rendering. Never rely on client-side auth checks alone. | Client-side checks can be bypassed trivially. |
| 1.5 | Failed login attempts **must** be rate-limited: max 5 attempts per IP per 15-minute window. | Prevents brute-force attacks. |
| 1.6 | Admin passwords **must** be at least 12 characters with mixed case, numbers, and symbols. | Strong passwords resist dictionary attacks. |
| 1.7 | Only pre-registered admin emails can log in. There is **no** public registration page for admin accounts. | Prevents unauthorized account creation. |

---

## 2. Invitation Token Security

| # | Rule | Rationale |
|:--|:-----|:----------|
| 2.1 | Tokens **must** be generated using `crypto.randomBytes(32)` encoded as base64url (43 characters). Never use sequential IDs, UUIDs v1, or predictable patterns. | Cryptographic randomness prevents guessing/enumeration. |
| 2.2 | Tokens **must not** contain any guest PII (name, email, phone). The token is an opaque lookup key only. | Prevents information leakage via URL. |
| 2.3 | Each token **must** have an expiration date (`token_expires_at`). Default: RSVP deadline + 7 days grace period. | Limits the useful lifetime of shared/leaked tokens. |
| 2.4 | Expired tokens **must** show the same "Invitation Not Found" page as invalid tokens. Never reveal *why* a token was rejected. | Prevents attackers from distinguishing valid-but-expired tokens from invalid ones. |
| 2.5 | Admin **must** be able to deactivate any token instantly via the dashboard (`is_active = false`). | Allows response to compromised tokens. |
| 2.6 | Every token access **must** be logged (`access_logs` table) with hashed IP, user agent, and timestamp. | Enables detection of suspicious sharing. |
| 2.7 | If a token exceeds the access threshold (default: 15 unique IPs), the admin **must** receive an alert. | Early warning system for viral sharing. |
| 2.8 | Once an RSVP is submitted, the token enters a **locked** state. Further modifications require a change request that goes to the admin for approval. | Prevents tampering after submission. |

---

## 3. Data Protection & Privacy

| # | Rule | Rationale |
|:--|:-----|:----------|
| 3.1 | All guest PII (names, emails, phones, dietary info, messages) **must** only be accessible through authenticated admin API routes. | Prevents unauthorized data access. |
| 3.2 | The RSVP endpoint (`/api/rsvp/[token]`) **must** return only the minimum fields needed for the form: `first_name`, `party_name`, `party_size`, `rsvp_status`. Never expose email, phone, or internal IDs. | Principle of least privilege. |
| 3.3 | IP addresses in `access_logs` **must** be stored as SHA-256 hashes, not raw IPs. | Privacy compliance; hashed IPs allow comparison without storing raw data. |
| 3.4 | Guest data **must not** be cached in browser storage (`localStorage`, `sessionStorage`, cookies). | Prevents data leakage on shared devices. |
| 3.5 | Database **must** use Supabase Row Level Security (RLS). Guest data requires admin role; token lookups use a service role scoped to read-only on the token column. | Defence in depth — even if the API is bypassed, the DB enforces access control. |
| 3.6 | All Supabase API keys **must** be stored in environment variables (`.env.local`). The `SUPABASE_SERVICE_ROLE_KEY` **must never** be exposed to the client — it is server-side only. | Service role key has full DB access; leaking it compromises everything. |
| 3.7 | `.env.local` and any file containing secrets **must** be in `.gitignore`. | Prevents accidental commit of secrets to version control. |
| 3.8 | *(Optional)* Consider adding a privacy notice on the RSVP page informing guests what data is collected and how it's used. | GDPR/privacy best practice, especially if any guests are EU-based. |

---

## 4. API Hardening

| # | Rule | Rationale |
|:--|:-----|:----------|
| 4.1 | All API routes **must** validate and sanitize input. Use schema validation (e.g., Zod) for all request bodies. | Prevents injection attacks and malformed data. |
| 4.2 | RSVP submission **must** be rate-limited: max 5 requests per token per hour. | Prevents automated spam or abuse. |
| 4.3 | All API responses **must** use generic error messages. Never expose stack traces, SQL errors, or internal details. | Prevents information disclosure to attackers. |
| 4.4 | API routes **must** set proper security headers via Next.js middleware: | Defence in depth via HTTP headers. |
|     | — `X-Content-Type-Options: nosniff` | |
|     | — `X-Frame-Options: DENY` | |
|     | — `Referrer-Policy: strict-origin-when-cross-origin` | |
|     | — `Content-Security-Policy` (strict, no inline scripts) | |
|     | — `Strict-Transport-Security: max-age=31536000` | |
| 4.5 | CORS **must** be restricted to the production domain only. No wildcards (`*`). | Prevents cross-origin API abuse. |
| 4.6 | File uploads (if any, e.g., admin photo uploads) **must** validate file type, enforce size limits (<5MB), and scan/strip EXIF metadata. | Prevents malicious file uploads and metadata leakage. |

---

## 5. Infrastructure & Deployment

| # | Rule | Rationale |
|:--|:-----|:----------|
| 5.1 | The production site **must** be served exclusively over HTTPS. Vercel provides this automatically. | Encrypts all data in transit. |
| 5.2 | Vercel preview deployments **must** be password-protected or restricted to team members. | Prevents search engines from indexing preview URLs or guests finding unfinished versions. |
| 5.3 | Database backups **must** be enabled on Supabase (enabled by default on paid plans; on free tier, implement manual export on a weekly schedule). | Disaster recovery — guest data is irreplaceable close to the wedding. |
| 5.4 | Dependencies **must** be audited regularly: run `npm audit` before each deployment. No known critical vulnerabilities allowed in production. | Supply chain security. |
| 5.5 | Use `npm ci` (not `npm install`) in CI/CD for deterministic, reproducible builds. | Prevents unexpected dependency changes. |
| 5.6 | Enable Vercel's DDoS protection and Web Application Firewall (WAF). | Protects against volumetric attacks targeting the RSVP endpoint. |

---

## 6. QR Code Specific Security

| # | Rule | Rationale |
|:--|:-----|:----------|
| 6.1 | QR codes **must** encode only the HTTPS URL. Never embed guest data directly in the QR payload. | Anyone with a QR scanner app can read the raw payload. |
| 6.2 | QR code images for printing **must** be generated server-side and stored temporarily (not permanently in a public bucket). | Prevents search engine indexing of QR images. |
| 6.3 | Printed QR codes **should** include a short human-readable code below (last 6 chars of token) for manual entry as a fallback. | Accessibility — some guests may have trouble scanning. |
| 6.4 | Admin **should** advise guests not to post photos of their invitations (with QR codes visible) on social media. | Prevents unauthorized scanning of QR codes from social media photos. |

---

## 7. Incident Response Playbook

> What to do if something goes wrong.

### 🚨 Token Leaked / Going Viral
1. Admin deactivates the specific token in the dashboard
2. Generate a new token for the legitimate guest
3. Send them the new QR code via private channel (email/WhatsApp)
4. Review `access_logs` to understand the scope

### 🚨 Suspicious Bulk Access
1. Check admin alerts for tokens with high access counts
2. Review IP patterns in `access_logs`
3. Deactivate affected tokens
4. Consider enabling the optional secondary verification step (name confirmation)

### 🚨 Admin Account Compromised
1. Immediately change the admin password via Supabase dashboard
2. Revoke all active sessions
3. Review audit logs for unauthorized changes
4. Rotate `SUPABASE_SERVICE_ROLE_KEY` if necessary

### 🚨 Data Breach Suspected
1. Rotate all Supabase API keys immediately
2. Review Supabase audit logs
3. If guest PII was exposed, notify affected guests within 72 hours
4. Document the incident and remediation steps

---

## Summary Checklist

- [ ] All tokens are cryptographically random (32 bytes)
- [ ] No PII in URLs or QR payloads
- [ ] Admin auth uses HTTP-only secure cookies
- [ ] All API inputs validated with Zod schemas
- [ ] Rate limiting on RSVP and login endpoints
- [ ] RLS enabled on all Supabase tables
- [ ] Environment variables for all secrets
- [ ] `.env.local` in `.gitignore`
- [ ] Security headers configured in middleware
- [ ] Access logging enabled with hashed IPs
- [ ] Token expiration enforced
- [ ] Admin alerts for suspicious activity
- [ ] HTTPS enforced (Vercel default)
- [ ] Regular `npm audit` before deployments
- [ ] Incident response playbook reviewed by all admins
