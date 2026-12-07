# Security

## 1. Threat Model (high level)

| Asset | Threat | Impact |
|---|---|---|
| Phone numbers | Enumeration, leakage | Harassment, privacy violation |
| OTP / custody codes | Brute force, interception | Account takeover, false custody claims |
| Payment state | Callback forgery, replay | Free loans, double refunds |
| Fund ledgers | Tampering | Financial loss, legal exposure |
| Dispute evidence | Unauthorized access | Privacy, coercion |
| Admin accounts | Privilege misuse | Data loss, fraud |
| Chat | Harassment, spam | User harm, reputation |

Trust boundaries: browser ↔ API, API ↔ providers, API ↔ DB/storage, admin ↔ admin API.

## 2. Authentication and Sessions

- OTP-only login; 6 digits; 2-min TTL; 5 attempts; rate limits (5/hour/phone, 20/min/IP).
- Codes compared in constant time; stored as HMAC-SHA256 with server pepper.
- JWT HS256 access (15 min) + refresh (14 days, rotating, reuse detection) in HttpOnly,
  Secure (prod), SameSite=Lax cookies. No tokens in localStorage.
- Sessions revocable (`user_sessions`, `admin_sessions`); suspension revokes all.
- Login responses do not reveal account existence.

## 3. Authorization

- Role matrix enforced in middleware + service re-checks (defense in depth).
- Ownership checks against authenticated principal, never client-supplied IDs.
- 404 vs 403 chosen to avoid existence leaks for private resources.
- Admin every mutation audited; support has no financial access.

## 4. Input Handling

- All bodies validated (serde + validator / zod on client for UX only).
- SQL via SeaORM parametrization; no raw string interpolation.
- Rich text not supported (plain text fields); React escapes by default; no `dangerouslySetInnerHTML`.
- Uploads: max 5 MB; MIME allow-list JPEG/PNG/WebP; magic-byte sniffing; re-encode optional;
  random storage keys; private bucket for evidence with signed URLs.
- Path traversal impossible (keys generated server-side).
- Pagination/limit caps; maximum page size 50.

## 5. CSRF and CORS

- Same-origin deployment; no CORS headers.
- Mutations require `X-Requested-With: XMLHttpRequest` and matching Origin/Referer.
- SameSite=Lax cookies.
- WebSocket handshake validates Origin + cookie.

## 6. Rate Limiting and Abuse

| Scope | Limit |
|---|---|
| Global per IP | 120 req/min |
| Auth endpoints | 20 req/min/IP; 5 OTP/hour/phone |
| Code send | 3/hour per loan-purpose; 120 s cooldown |
| Uploads | 10/min/user |
| Chat send | 30/min/user |
| Listing creation | 30 active/user |
| Requests | max 2 non-terminal loans; 1 pending per book |

Implementation: Nginx `limit_req` (coarse) + API middleware (fine, per principal).
429 responses include Retry-After.

## 7. Payments

- Never trust redirect/callback parameters; server-side verify against provider.
- Verify amount + order id; reject mismatches, alert admin.
- Idempotent processing by provider `track_id` (unique index).
- Refund unique per payment; retries capped; manual queue on failure.
- No card data stored; only provider identifiers and statuses.
- Webhook endpoint rate-limited and IP-allow-listed where provider supports it.

## 8. Data Protection

| Data | At rest | In transit | Access |
|---|---|---|---|
| Phone | plaintext in DB (needed for SMS); masked in logs/UI | TLS | user, admin; support masked |
| OTP/codes | HMAC only | TLS (SMS) | never readable |
| Tokens | refresh hash only | TLS/HttpOnly | server |
| Book photos | public bucket | TLS | public |
| Dispute evidence | private bucket | TLS | participants + reviewer/admin via signed URL |
| Chat | DB plaintext | TLS/WS | participants; support only reported context |
| Payments | provider refs | TLS | parties, admin |

- No PII in application logs; phones masked (`0912***4567`); IP salted-hashed for sessions.
- Backups encrypted at rest (S3 server-side) and access-restricted.
- Data retention per schema §12.

## 9. Secrets and Configuration

- All secrets via env; `.env` never committed; `.env.example` contains placeholders only.
- Separate credentials per environment; least-privilege DB user (no superuser).
- JWT/pepper rotation procedure documented; rotation invalidates sessions/codes gracefully.
- Startup validates required config and refuses production with mock providers.

## 10. Infrastructure

- TLS everywhere (Let’s Encrypt, auto-renew); HSTS in production.
- Security headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `X-Frame-Options: DENY`, CSP (Next-compatible, no unsafe-inline scripts),
  `Permissions-Policy` minimal.
- Docker: non-root users, read-only where possible, no exposed DB/MinIO ports.
- Firewall: only 22 (restricted), 80, 443.
- OS and dependencies patched monthly; critical CVE within 48 h.

## 11. Admin Security

- Admin phones pre-provisioned by DB/CLI; no self-service admin signup.
- Role changes require re-login (`token_version` bump).
- Every mutation audited (actor, target, before/after, reason, IP hash).
- Support phone access is masked; full reveal only via dispute context, audited.
- Session timeout same as users; admins should use unique devices.

## 12. Logging and Monitoring

- JSON logs: request_id, route, status, latency, user_id (internal), error code.
- Alert candidates: 5xx rate, payment verify mismatches, refund manual queue growth,
  repeated auth failures, admin login failures, disk/DB health.
- No sensitive data in logs; log retention 30 days hot, 90 days cold (ops choice).

## 13. Backup and Recovery

- Daily `pg_dump` 03:00 Asia/Tehran to private bucket; 14 days.
- MinIO data included in volume snapshot weekly (or `mc mirror`).
- Restore drill before public launch; documented RTO 4 h, RPO 24 h.
- Ledger integrity check script: `SUM(fund_ledger.amount)` vs expected reconciliation.

## 14. Privacy and Legal

- Publish privacy policy, terms, lending rules, fund rules before launch.
- Collect minimum data: phone, display name, city, optional avatar/bio.
- No precise location, no address, no ID documents in MVP.
- Consent for phone sharing is explicit, per loan.
- Age 18+ stated in terms.
- Account deactivation anonymizes profile; financial records retained.
- Fund wording avoids “insurance”; legal review gate (ADR-029).

## 15. OWASP Top 10 Mapping

| Risk | Mitigation |
|---|---|
| A01 Broken access control | Role matrix, ownership checks, tests per endpoint |
| A02 Cryptographic failures | TLS, hashed codes/sessions, no secrets in code |
| A03 Injection | ORM parameters, validation, plain-text rendering |
| A04 Insecure design | State machine, ledger invariants, ADR gate |
| A05 Misconfiguration | Startup checks, headers, least privilege, no mock in prod |
| A06 Vulnerable components | Pinned deps, monthly audit (`cargo audit`, `npm audit`) |
| A07 Auth failures | OTP limits, rotation, reuse detection, revocation |
| A08 Integrity failures | Idempotency, signed provider verification, audit log |
| A09 Logging failures | Structured logs, alerts, no PII |
| A10 SSRF | No user-supplied URLs fetched server-side; provider hosts fixed |

## 16. Pre-Launch Security Checklist

- [ ] `cargo audit` / `npm audit` clean or triaged.
- [ ] Production env: no mock providers, Secure cookies, HSTS/CSP verified.
- [ ] zibal + SMS credentials scoped; callback URL exact.
- [ ] Rate limits tested (429 behavior).
- [ ] AuthZ matrix tests green for all roles.
- [ ] No plaintext OTP/codes/phones in logs (grep sample logs).
- [ ] Backup restore tested; ledger reconciliation script passes.
- [ ] Legal pages published; fund wording reviewed.
- [ ] Admin accounts limited and audited.
