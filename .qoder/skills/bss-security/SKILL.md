---
name: bss-security
description: Security engineering and mandatory security review for BSS. Use for any authentication, OTP, JWT/session, authorization/RBAC, admin panel, payment, ledger, WebSocket, upload, logging, privacy, rate-limiting, CSRF, secrets, or audit-logging change; activate before finishing any sensitive feature.
---

# BSS Security

## Purpose
Enforce the security model that protects money, custody codes, phone numbers, and admin
power. Sensitive features are never "done" without this review.

## Activation Conditions (mandatory)
Always activate for: signup/login, OTP send/verify, JWT/session handling, permissions,
admin panel, Zibal payment, callback/webhook, transaction verification, ledgers and fee
split, WebSocket, image/evidence upload, disputes. Also activate for any new endpoint,
dependency, log statement, or infrastructure change.

## Required Inputs
- `docs/08-security/SECURITY.md` and `docs/04-architecture/AUTHORIZATION.md`
- Threat model rows relevant to the feature
- Data classification of every field the feature touches

## Execution Guidelines
1. Authentication: phone OTP only; 6 digits, 2-min TTL, 5 attempts, 60 s resend,
   5/hour/phone; compare hashes in constant time; never log plaintext OTP.
2. Sessions: short access JWT (15 min) + rotating refresh (14 days) in HttpOnly, Secure,
   SameSite=Lax cookies; detect refresh reuse and revoke the family.
3. CSRF: mutations require `X-Requested-With: XMLHttpRequest` and same-origin check.
4. Authorization: enforce server-side on every endpoint per the matrix; role checks
   happen in handlers/middleware, never rely on frontend hiding.
5. Input: validate and bound everything; reject unknown fields; parameterized queries.
6. Uploads: check size + MIME + magic bytes; public images vs private evidence buckets;
   private access only via short-lived signed URLs.
7. Payments: verify callback authenticity; idempotent by `track_id`; never trust client
   amount; compute split server-side.
8. Logging: mask phones, hash IPs, never log OTPs, codes, tokens, cookies, or secrets.
9. Admin: separate admin auth tables; three roles; append-only audit log for every
   privileged action and settings change.
10. Secrets only via environment; no secrets in images, repo, logs, or error messages.

## Expected Outputs
- Security review notes with pass/fail per checklist item
- Tests for unauthorized access, role boundaries, CSRF, rate limits, and PII leakage
- Documented threat-model delta for new attack surfaces

## Quality Checklist
- [ ] Every new endpoint: auth + role + validation + error codes
- [ ] OTP/code plaintext absent from logs, DB, and responses
- [ ] Phone numbers never exposed publicly or unmasked in logs
- [ ] Rate limits applied to auth, code sends, uploads, and public search
- [ ] Cookies correct (HttpOnly/Secure/SameSite/path)
- [ ] Audit row written for admin mutations
- [ ] Dependency and secret scan clean

## BSS-Specific Rules
- Codes and OTPs stored as HMAC-SHA256 only, with a server pepper.
- Support role cannot see finance or change settings; dispute reviewer cannot touch
  finance/settings; only admin sees full ledgers.
- IP addresses are hashed; retention policies follow SECURITY.md.
- OWASP Top 10 and API Top 10 mapping must remain satisfied.

## References
- `docs/08-security/SECURITY.md`
- `docs/04-architecture/AUTHENTICATION.md`, `AUTHORIZATION.md`
- `docs/06-api/API_SPECIFICATION.md` (security conventions)
- `AGENTS.md` §2, §6
