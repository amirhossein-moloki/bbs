# Authentication

## 1. Overview

- Users authenticate with **phone + SMS OTP**. There are no passwords in the MVP.
- On success the API issues **access** and **refresh** JWTs and sets them as HttpOnly
  cookies. The browser never reads or stores tokens in JS.
- Admins use the same OTP flow but must exist in `admin_users` with a role; otherwise the
  login attempt is rejected (no admin session is created).
- All timestamps UTC; cookies scoped to the app domain.

## 2. Phone Normalization

Accepted input: `09XXXXXXXXX`, `9XXXXXXXXX`, `+989XXXXXXXXX`, with Persian/Arabic digits.
Normalized form: `09XXXXXXXXX` (11 digits, leading 0). Invalid → `AUTH_001`.
One normalized phone = one account (`UNIQUE`).

## 3. OTP Challenge

| Parameter | Value |
|---|---|
| Code | 6 numeric digits, cryptographically random |
| Storage | `otp_challenges.hash = HMAC_SHA256(code, OTP_PEPPER)`; never plaintext |
| TTL | 120 s (`OTP_TTL_SECONDS`) |
| Attempts | max 5; each wrong attempt increments; 5th wrong invalidates |
| Resend | allowed after 60 s; new challenge row; previous invalidated |
| Rate limits | 5 sends/hour/phone; 20 auth requests/min/IP |
| Purpose | `login` (only purpose in MVP) |
| Cleanup | expired rows purged daily |

Compare with constant-time equality. The OTP response never reveals whether the phone
exists (same response shape for new/existing).

**Development bypass (non-production only).** With `SKIP_OTP=true`, the code `000000`
verifies any live, unexpired challenge (it is still consumed normally) for both user and
admin login. The API logs a startup warning while it is active and refuses to start when
`APP_ENV=production`; never enable it on a public deployment.

## 4. Login / Registration Flow

```mermaid
sequenceDiagram
  participant C as Client
  participant A as API
  participant S as Melipayamak
  C->>A: POST /auth/otp/request {phone}
  A->>S: send OTP (pattern)
  A-->>C: 200 {challenge_id, expires_in}
  C->>A: POST /auth/otp/verify {challenge_id, code}
  A->>A: verify hash, attempts, TTL
  A->>A: find/create user; create session
  A-->>C: 200 {user, onboarded} + Set-Cookie access & refresh
```

New user: `users.status = pending_profile`, `display_name = null`. The client routes to
onboarding; lending endpoints return `PROFILE_001` until complete.

## 5. Tokens

### Access token (JWT, HS256)
Claims: `sub` (user id), `sid` (session id), `typ: "access"`, `iat`, `exp` (+15 min),
`ver` (token version).
Not accepted from query strings; only from the cookie (or `Authorization: Bearer` for
internal tooling, same validation).

### Refresh token (JWT, HS256)
Claims: `sub`, `sid`, `typ: "refresh"`, `iat`, `exp` (+14 days), `jti`.
Stored as hash in `user_sessions.refresh_hash` with rotation counter.

### Rotation and reuse detection
- Every refresh issues a new refresh token and updates `refresh_hash` (single use).
- If a refresh token is presented whose hash ≠ stored hash → assume theft:
  revoke the session row, clear cookies, force re-login (`AUTH_007`).
- Sessions have `revoked_at`; logout sets it. Admin suspension revokes all user sessions.

## 6. Cookies

| Cookie | Value | Attributes |
|---|---|---|
| `bss_at` | access JWT | HttpOnly, Secure (prod), SameSite=Lax, Path=/, Max-Age=900 |
| `bss_rt` | refresh JWT | HttpOnly, Secure (prod), SameSite=Lax, Path=/api/v1/auth, Max-Age=1209600 |

`COOKIE_DOMAIN` from env. `Secure=false` only for local/staging over HTTP.

## 7. CSRF Strategy

- SameSite=Lax blocks cross-site POST cookies in modern browsers.
- In addition, every mutation endpoint requires header `X-Requested-With: XMLHttpRequest`
  and an `Origin`/`Referer` matching `APP_URL`. Missing/mismatched → 403 `AUTH_009`.
- GET endpoints are side-effect free.
- WebSocket handshake checks `Origin` and the access cookie.

## 8. Authorization Hook

Middleware order: request_id → rate limit → CORS (none; same-origin) → auth (optional) →
role guard (admin routes) → handler. Public routes skip auth; protected routes return
`AUTH_007` (401) without a valid access cookie; refresh is attempted client-side once on
401 before redirecting to login.

## 9. Session Table

`user_sessions`: id, user_id, refresh_hash, refresh_counter, user_agent, ip_hash, created_at,
last_used_at, revoked_at, revoked_reason. Max 10 active sessions/user (oldest revoked).
IP stored as salted hash only.

## 10. Admin Authentication

- Same OTP flow. After verification, lookup `admin_users` by phone.
- If none → `AUTH_008` (“not authorized for admin panel”); do not create a user session.
- Admin session JWT includes `arole` claim (`admin|support|dispute_reviewer`); role changes
  require re-login (token invalidation via `token_version`).
- Admin login success/failure writes `admin_audit_log` (`action = admin_login`).

## 11. Edge Cases

| Case | Behavior |
|---|---|
| OTP SMS provider down | Return 200 but mark challenge `send_failed`? No — return `SMS_001` (503) and allow resend; log. |
| Same phone, two browsers | Separate sessions; both valid until max 10 |
| Phone changed by user | Not supported in MVP (manual admin process) |
| Refresh expired | 401 → login page |
| Access token valid but session revoked | Reject (401), clear cookies |
| Suspended mid-session | All sessions revoked on suspension; API denies mutations |
| Deactivated account | Login denied (AUTH_006) |

## 12. Security Notes

- OTP 6 digits + 5 attempts + rate limits reduces brute force to negligible.
- Never return whether a phone is registered.
- Never log codes, JWTs, cookies, refresh hashes, or full phones.
- HMAC pepper is env-only and rotatable (rotation invalidates outstanding codes; acceptable
  semantics: users request new).
