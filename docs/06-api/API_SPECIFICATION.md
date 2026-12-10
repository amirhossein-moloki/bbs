# API Specification

Base path: `/api/v1`. JSON only (`application/json`). Persian error messages; stable codes
in `04-architecture/ERROR_HANDLING.md`. Auth via HttpOnly cookies (see AUTHENTICATION).

## 1. Conventions

- **Pagination:** `?page=1&limit=20` (limit ≤ 50). Response:
  `{ "data": [...], "meta": { "page":1, "limit":20, "total":123, "has_next":true } }`.
- **Cursor (messages):** `?before_id=<uuid>&limit=50` → `{ "data": [...], "meta": { "has_more": true } }`.
- **IDs:** UUID strings. **Dates:** ISO 8601 UTC in API; UI converts to Jalali/Tehran.
- **Money:** integer IRR fields named `*_irr`. UI divides by 10 for Toman.
- **Mutations:** require header `X-Requested-With: XMLHttpRequest`; same-origin enforced.
- **Idempotency:** payment callback/verify; refund by payment; accept/reject conflicts return 409.
- **Rate limits:** headers `X-RateLimit-Limit/Remaining/Reset`; 429 includes `Retry-After`.
- **Success:** 200/201/204. **Errors:** `{ "error": { code, message, details?, request_id } }`.

## 2. Auth

### POST `/auth/otp/request`
```json
{ "phone": "09123456789" }
```
200 → `{ "challenge_id": "uuid", "expires_in": 120, "resend_after": 60 }`
Errors: AUTH_001, AUTH_005, AUTH_006, SMS_001.

### POST `/auth/otp/verify`
```json
{ "challenge_id": "uuid", "code": "123456" }
```
200 → sets HttpOnly cookies; `{ "user": <same shape as GET /me>, "onboarded": false }`
Errors: AUTH_002/003/004/006.

### POST `/auth/refresh`
No body; refresh cookie required. 200 rotates cookies → `{ "user": <same shape as GET /me> }`.
Errors: AUTH_007 (reuse revokes the session).

### POST `/auth/logout`
Revokes current session, clears cookies. 204.

### GET `/me`
200 → user profile + counters:
```json
{ "id":"...", "phone":"0912***6789", "display_name":"سارا",
  "city":{"id":1,"name_fa":"تهران"}, "avatar_url":null, "bio":null,
  "status":"active", "stats":{ "completed_loans":3, "on_time_returns":3,
  "late_returns":0, "damages":0, "lost":0, "avg_rating":4.7, "rating_count":5 } }
```

### PATCH `/me`
`{ "display_name":"...", "city_id":1, "bio":"..." }` → 200 profile (same shape as GET `/me`).
`bio: null` clears it. Errors: PROFILE_001, VALIDATION_001.

### POST `/me/avatar`
`multipart/form-data` field `file` (image only). 200 `{ "avatar_url": "https://..." }` — an
absolute public URL served from the public storage bucket. Errors: PROFILE_002, UPLOAD_001.

### GET `/users/:id` (public)
Display name, city, avatar, `joined_at` (month), stats, rating summary, recent visible
ratings (last 5). No phone. 404 NOT_FOUND_001.

## 2.1 Reference data

Public, cacheable, no auth. Used by filters, forms, and onboarding.

### GET `/cities`
200 → `{ "data": [{ "id": 1, "name_fa": "تهران", "slug": "tehran" }] }`

### GET `/categories`
200 → `{ "data": [{ "id": 5, "name_fa": "ادبیات", "slug": "literature" }] }`

### GET `/settings/public`
Public display settings only (no finance internals, no admin values). 200:
`{ "participation_amount_irr": 200000, "payment_deadline_hours": 24,
"active_loans_limit": 2, "renewal_days": 15, "dispute_window_days": 7,
"rating_window_days": 30, "max_book_images": 3, "max_active_listings": 10 }`

## 2.2 Catalog suggestions (ADR-033)

Authenticated member endpoints backing the book form's optional autocomplete
(`q` ≤100 chars, max 8 results, empty array when nothing matches). The catalog is
organic — rows are created automatically from what members list; selection is always
optional and free text is accepted.

### GET `/references/works?q=`
`200 → [{ "id":"...", "title":"...", "author":"...", "translator":"...|null",
"publisher":"...|null", "isbn":"978...|null" }]` — match on title, author, or ISBN.

### GET `/references/authors?q=` · `/references/translators?q=` · `/references/publishers?q=`
`200 → [{ "id":"...", "name":"..." }]`. 401 for guests.

All suggestion endpoints exclude merged rows (`merged_into_id IS NOT NULL`); a member
who types a merged spelling still resolves to the survivor on book write (ADR-036).

### POST `/references/reports` (planned — ADR-036)
Member reports a duplicate catalog row from a book page:
`{ "entity_type":"author|translator|publisher|work", "entity_id":"...", "duplicate_of_id":"...", "note":"..." }`
→ 201 the pending `catalog_duplicate_candidates` row (idempotent per pair; returns the
existing pending row). `reason='user_report'`, rate limited to 5/day/user
(`429 RATE_001`). `GET /books/:id` additionally returns `author_id`,
`translator_id`, `publisher_id` (additive) so the dialog can reference rows.


## 3. Books

### GET `/books`
Query: `q`, `category_id`, `city_id`, `condition`, `availability=available|on_loan|all`
(default `available`), `owner_id`, `sort=newest|oldest|title|duration`, `page`, `limit`.
`q` is a normalized substring match over title, author, translator, publisher, and ISBN.
200:
```json
{ "data":[{ "id":"...", "title":"...", "author":"...", "cover_url":"...",
  "condition":"good", "city":{"id":1,"name_fa":"تهران"},
  "duration_days":15, "owner":{"id":"...","display_name":"رضا","avg_rating":4.5},
  "availability":"available", "created_at":"..." }],
  "meta":{ "page":1,"limit":20,"total":42,"has_next":true } }
```
Only `status=active` books. With `availability=available` (default) books currently on a
non-terminal loan are excluded.

### GET `/me/books`
Owner's own listings, including paused/hidden/removed. Query `status=active|paused|hidden|removed`,
`page`, `limit`. Items are book cards plus `availability` and `status`. Auth required.

### GET `/books/:id`
200 full listing + `availability` (`available|awaiting_payment|on_loan|paused|removed`),
`active_loan_id?`, `is_owner`, `my_pending_request`, images (cover first), owner public card,
similar (4). 404 BOOK_007.

### POST `/books`
```json
{ "title":"...", "author":"...", "translator":"...", "publisher":"...", "isbn":"978-0-306-40615-7",
  "category_id":5, "condition":"good",
  "city_id":1, "description":"...", "estimated_value_irr":3000000, "duration_days":15 }
```
`translator` and `publisher` are optional (≤120 chars each) and are returned in the
detail response. `isbn` is optional; digits (Persian/Arabic included) are normalized,
hyphens stripped, and an ISBN-10 is converted to ISBN-13 — the stored/returned value is
the 13-digit form. Invalid checksum → VALIDATION_001 with `details.field="isbn"`. On
create, the server also upserts the author/translator/publisher reference rows and the
`works` catalog entry (ADR-033). 201 → book. Errors: BOOK_001/005, VALIDATION_001.

### PATCH `/books/:id`
Partial update; same fields + `status` (`active|paused`). Owner only. For the optional
text fields (`translator`, `publisher`, `description`), `isbn`, and
`estimated_value_irr`, sending JSON `null` clears the value; omitting the field keeps
it unchanged.
Errors: BOOK_004, AUTHZ_001.

### DELETE `/books/:id`
Soft-remove. 204. Errors: BOOK_004.

### POST `/books/:id/images`
Multipart `file` + `is_cover?`. 201 `{ "id","url","is_cover","sort_order" }`.
Errors: BOOK_002/003, UPLOAD_001.

### DELETE `/books/:id/images/:imageId`
204; must keep ≥1 image (BOOK_001).

## 4. Requests

### POST `/books/:id/requests`
No body (optional `note` ≤300 not displayed? omit in MVP). 201:
```json
{ "id":"...", "status":"pending", "expires_at":"...",
  "book":{ "id","title" }, "conversation_id":"..." }
```
Errors: REQ_001/002/003/004.

### GET `/me/requests` · GET `/me/incoming-requests`
Filters `status`, paginated; items include `role` (`owner|borrower`), book summary
(`id`, `title`, `author`, `cover_url`), counterparty public summary, timestamps,
`conversation_id`, and resulting `loan_id` if any.

### GET `/requests/:id`
Participant only (owner/borrower). 404 if not. Includes `conversation_id`, counterparty
public summary, book summary, status, timestamps.

### POST `/requests/:id/accept`
Owner only, pending. 200 → `{ "loan_id":"...", "status":"awaiting_payment",
"amount_irr":200000, "payment_deadline_at":"..." }`. Errors: REQ_005/006, BOOK_004.

### POST `/requests/:id/reject`
Owner only; 200 `{ "status":"rejected" }`. Errors: REQ_005/006.

### POST `/requests/:id/cancel`
Borrower only; pending or accepted-unpaid. 200 status; refund if paid (rare path documented
via loan cancel). Errors: REQ_005.

## 5. Loans

### GET `/me/loans`
`role=borrower|owner`, `status`, paginated. Items: book cover/title, counterparty public
summary, status, due_date, overdue_days, next_action.

### GET `/loans/:id`
Participant only. Includes `conversation_id` (nullable), timeline (loan_events), payment summary (no provider internals; status includes `refunded` with `refund_status` populated for refunded payments),
codes state (no plaintext), counterparty phone if shared, rating eligibility, dispute refs,
and `actions` array computed server-side.

### POST `/loans/:id/payment`
Borrower, `awaiting_payment`, before deadline. 200 →
`{ "payment_id":"...", "redirect_url":"https://gateway.zibal.ir/start/...", "amount_irr":200000 }`
Errors: PAY_001/002/005, PAY_003.

### GET `/payments/callback?trackId=...&success=...`
Server verifies; redirects (302) to `/payment/result?status=paid|failed&loan=<id>`.
Never returns trust based on query. Idempotent.

### POST `/loans/:id/handover/start`
Owner, `awaiting_handover`. 200 `{ "expires_in":600, "sent_to":"borrower" }` (no code).
Errors: CODE_004/005.

### POST `/loans/:id/handover/confirm`
```json
{ "code": "123456" }
```
200 `{ "status":"active", "due_date":"2026-01-05" }`. Errors: CODE_001/002/003/005.

### POST `/loans/:id/return/start`
Borrower, `active`. 200 `{ "expires_in":600, "sent_to":"owner" }`.

### POST `/loans/:id/return/confirm`
```json
{ "code": "123456" }
```
200 `{ "status":"completed", "returned_at":"..." }`. Errors: CODE_*.

### POST `/loans/:id/cancel`
Participant, pre-handover. Body `{ "reason": "no_show|mutual|other", "note?":"..." }`.
200 `{ "status":"cancelled", "refund_status":"processing|completed|none" }`.
Errors: REFUND_001, AUTHZ_001.

### POST `/loans/:id/renew`
Borrower, active, before/≤3 days after due, renewal_count=0. 200 `{ "renewal_status":"requested" }`.
Errors: RENEW_001/002.

### POST `/loans/:id/renew/approve` · `/renew/reject`
Owner only. Approve 200 `{ "due_date":"..." }`.

### POST `/loans/:id/share-phone`
Participant, accepted+. 200 `{ "shared": true }`. DELETE same path revokes → `{ "shared": false }`.

### POST `/loans/:id/ratings`
Participant, completed, within window.
```json
{ "stars": 5, "comment": "کتاب سالم و تحویل به‌موقع" }
```
201 rating. Errors: RATE_001/002/003/004.

### POST `/loans/:id/disputes`
Participant, active/overdue/≤7d after completion.
```json
{ "type":"damage", "description":"..." }
```
201 `{ "id","status":"open" }`. Evidence uploaded via `POST /disputes/:id/evidence`.
Errors: DISP_001/002/003.

### GET `/me/disputes` · GET `/disputes/:id`
Participant (reviewers/admin use admin API). Detail includes evidence signed URLs (10 min).

### POST `/disputes/:id/evidence`
Participant, case open/under_review; multipart `file`; max 5. 201 `{ "id","url" }`.

## 6. Chat

### GET `/conversations?page=`
Participant. My conversations, newest activity first: `conversation_id`, counterparty
public summary, `request_id`, `loan_id?`, `last_message` excerpt, `unread_count`,
`updated_at`.

### GET `/conversations/:id`
Participant. Conversation header: counterparty public summary, book, `request_id`,
`loan_id?`, `writable`, `closed_reason?`. 404 for non-participants.

### GET `/conversations/:id/messages?before_id=&limit=50`
Participant. Newest first or chronological per spec: return ascending within page.
Hidden messages appear as `{ "id","hidden":true }` without body.

### POST `/conversations/:id/messages`
```json
{ "body": "سلام، فردا ساعت ۵ می‌توانم" }
```
201 message. Errors: AUTHZ_001, CONFLICT_001 (closed loan), RATE_LIMIT (LIMIT_001).

### POST `/messages/:id/report`
Participant; `{ "reason":"abuse|spam|other", "note?":"..." }` → 200.

### WS `/ws/conversations/:id`
Authenticated by cookie; origin-checked. Server → client events:
```json
{ "type":"message.created", "data": { "id","conversation_id","sender_id","body","created_at" } }
{ "type":"error", "error": { "code","message" } }
```
Client sends nothing except optional `{"type":"ping"}`. Reconnect with backoff; fetch missed
messages via REST `after_id`.

## 7. Notifications

| Method | Path | Behavior |
|---|---|---|
| GET | `/notifications?unread=1&page=` | paginated list |
| GET | `/notifications/unread-count` | `{ "count": 3 }` |
| POST | `/notifications/:id/read` | mark one |
| POST | `/notifications/read-all` | mark all |

## 8. Admin API

All under `/admin`, require admin token; role rules in AUTHORIZATION.md.

### Auth
`POST /admin/auth/otp/request` → same shape; `POST /admin/auth/otp/verify` → admin token
(403 AUTH_008 if phone not in admin_users); `POST /admin/auth/refresh`; `POST /admin/auth/logout`;
`GET /admin/me` → `{ id, name, role }`.

### Users
- `GET /admin/users?q=&status=&page=` — search by phone/name/id (phone masked in list; includes `admin_account` summary if the member's phone holds an admin row).
- `GET /admin/users/:id` — full profile, phone (`full` for `admin`, masked for `support`/`dispute_reviewer`), stats, loans, `admin_account`.
- `POST /admin/users/:id/suspend` — `{ "reason": "..." }` (admin only).
- `POST /admin/users/:id/unsuspend` — `{ "reason": "..." }` (admin only).

### Admins
- `GET /admin/admins?q=&role=&is_active=&page=&limit=` — list admin accounts (admin only; masked phones).
- `POST /admin/admins` — `{ "user_id"?, "phone"?, "name"?, "role", "reason"? }` — promote an existing user or create an admin by phone (admin only; audited).
- `PATCH /admin/admins/:id` — `{ "name"?, "role"?, "is_active"?, "reason"? }` — update name/role or toggle active state (admin only; revokes target admin sessions on role/deactivation; prevents self-lockout and last-admin removal).

### Books
- `GET /admin/books?q=&status=&owner_id=`
- `POST /admin/books/:id/hide` / `unhide` — `{ "reason": "..." }` (admin).
- `GET /admin/books/:id` — includes owner and loan history.

### Loans
- `GET /admin/loans?status=&phone=&loan_id=`
- `GET /admin/loans/:id` — full timeline, payments, refunds, disputes.
- `POST /admin/loans/:id/force-cancel` — `{ "reason": "..." }` (admin; refund rules apply).

### Disputes
- `GET /admin/disputes?status=&type=&page=`
- `GET /admin/disputes/:id` — evidence signed URLs.
- `POST /admin/disputes/:id/claim` — reviewer/admin → `under_review`.
- `POST /admin/disputes/:id/decision`
```json
{ "outcome":"no_action|compensate", "note":"...", "compensation_amount_irr": 2000000 }
```
Admin records payout afterwards via ledger endpoint.
- `POST /admin/disputes/:id/payout-record` — admin only: `{ "amount_irr": 2000000, "note":"..." }`
  → creates a `compensation_out` fund entry (validates cap + balance policy).

### Moderation
- `POST /admin/ratings/:id/hide` / `unhide` — `{ "reason":"..." }` (support/admin).
- `POST /admin/messages/:id/hide` — `{ "reason":"..." }` (support/admin; audit).

### Catalog review (planned — ADR-036, not implemented yet)
Capability `ManageCatalog` (`admin` + `support`; `dispute_reviewer` denied). Design:
`docs/04-architecture/CATALOG_REVIEW.md`. Merged reference rows are soft-deleted with a
one-hop redirect and disappear from §2.2 suggestions; physical book display strings are
never rewritten.
- `GET /admin/catalog/duplicates?entity_type=author|translator|publisher|work&status=pending|merged|dismissed&page=&limit=`
- `GET /admin/catalog/duplicates/:id` — both sides with usage counts (`books`, `works`).
- `POST /admin/catalog/duplicates/:id/merge` — `{ "survivor_id": "...", "reason": "..." }`; survivor must be one of the pair (`CAT_004`), both live (`CAT_003`), candidate pending (`CAT_001`); audited.
- `POST /admin/catalog/duplicates/:id/dismiss` — `{ "reason": "..." }`.
- `GET /admin/catalog/entities/:type?q=&page=&limit=` — search incl. merged badge.
- `POST /admin/catalog/merges` — manual merge `{ "entity_type", "survivor_id", "merged_id", "reason" }`; records a resolved `manual` candidate.
- `POST /admin/catalog/dedupe/run` — runs the similarity job now.

### Settings & ledgers
- `GET /admin/settings` / `PATCH /admin/settings` — `{ "values": { "fund_share_percent": 70 } }`;
  audited with before/after.
- `GET /admin/ledgers/fund?from=&to=&type=&page=`
- `GET /admin/ledgers/platform?...`
- `GET /admin/ledgers/{fund|platform}/export.csv` — CSV (admin).
- `POST /admin/ledgers/adjustment` — admin: `{ "ledger":"fund|platform", "amount_irr": ..., "note":"..." }`.

### Ops
- `GET /admin/dashboard` — counts: users, active listings, requests today, loans by status,
  payments today, refunds pending, disputes open, fund balance, platform balance.
- `GET /admin/audit-log?actor=&action=&target=&from=&to=`
- `GET /admin/sms-logs?status=&from=&to=`

## 9. Health

`GET /healthz` → `{ "status":"ok" }`. `GET /readyz` → checks DB and storage; 503 on failure.

## 10. Status Codes by Endpoint (summary)

| Group | Common statuses |
|---|---|
| Auth | 200, 400, 403, 410, 429 |
| Books | 200/201/204, 400, 403, 404, 409 |
| Requests | 200/201, 400, 403, 404, 409 |
| Payments | 200, 302 (callback), 400, 409, 502 |
| Codes | 200, 400, 409, 410, 429 |
| Disputes | 200/201, 400, 403, 409, 422 |
| Admin | 200/201, 401, 403, 404, 409, 422 |

## 11. OpenAPI

The machine-readable contract is `docs/06-api/openapi.yaml` (OpenAPI 3.0.3, maintained by
hand until utoipa annotation generation is introduced). It is embedded into the API binary
at compile time and served by the running server:

- `GET /api/v1/openapi.yaml` and `GET /api/v1/openapi.yml` — the spec
  (`application/yaml`).
- `GET /api/v1/docs` — Swagger UI (vendored offline under `api/static/swagger-ui/`,
  also reachable through the Next.js proxy at `http://localhost:3000/api/v1/docs`).

Swagger UI sends `X-Requested-With: XMLHttpRequest` on every non-GET request, so mutations
pass the CSRF middleware. Cookie auth uses the same origin, so sign in through the web app
first and then use "Try it out". Validate edits with:

```
npx --yes @redocly/cli@1.34.5 lint docs/06-api/openapi.yaml
```

This document remains the normative contract when the two disagree; update both in the
same change.

## 12. Sandbox mock implementation (frontend, 2026-12-08)

The Next.js app serves this contract from `web/app/api/v1/[...path]/route.ts` against an
in-memory, seeded store (`web/server/mock/`). It is a **sandbox**, not a backend.

Contract alignment: handover/return start+confirm, `POST|DELETE /loans/:id/share-phone`,
`GET /admin/ledgers/:ledger/export.csv`, `POST /admin/disputes/:id/payout-record`, and
`POST /admin/ledgers/adjustment` (ledger in body) match this document.

Documented sandbox simplifications (must be revisited by the backend):

| Area | Sandbox behavior | Required backend behavior |
|---|---|---|
| Dispute evidence | JSON `{ "images": [dataUrl] }` (max 5) | multipart file upload + signed URLs |
| Payout record | `{ "reference": "..." }` marks the decision's compensation as paid | creates `compensation_out` ledger entry with cap/balance checks |
| Payment callback | accepts GET or POST; verifies against mock provider state | GET callback verified with Zibal, server-side |
| Code send | returns full code state (no plaintext) | may return the documented subset `{expires_in, sent_to}` |
| Mock payments | `POST /payments/mock/complete` (dev only, disabled by `BSS_DISABLE_MOCK_PAYMENTS=1`) | not present in production |
| Chat realtime | client is WS-ready via `NEXT_PUBLIC_CHAT_WS_URL`; falls back to polling | WS `/ws/conversations/:id` with origin/cookie auth |

Backend status (M2, 2026-12-08): auth/OTP, refresh rotation, CSRF, profile and avatar,
admin auth, health, and the reference endpoints in §2.1 are implemented against
PostgreSQL with mock SMS and either mock local storage or S3/MinIO. M2 implements
`GET /users/:id`, books CRUD/images/search (§3), request create/cancel/accept/reject
(§4), conversations/messages/report and `WS /ws/conversations/:id` (§9), and
notifications with read state (§9). The frontend still serves its own mock layer until
switched at the end of M2.

M2 backend notes:

- `POST /books/:id/requests` and `POST /books` return `PROFILE_001` (403) until the
  user completes onboarding; all other lending endpoints additionally require an
  active account.
- Accepting a request atomically creates the `awaiting_payment` loan and its pending
  payment row, marks the request accepted, and expires every other `pending` request
  for the book. Payment/deadline jobs are M3.
- Chat is WebSocket-first with REST fallback; the event is `message.created`. The
  schema has no per-message read receipts, so `unread_count` in `GET /conversations`
  is currently always `0`.
- `GET /books/:id` computes `availability` as `removed|paused|awaiting_payment|on_loan|available`;
  `awaiting_payment` is distinct from `on_loan` after acceptance.

Backend status (M3, 2026-12-08): loans and money are implemented against PostgreSQL
with the mock payment provider; every endpoint in §5 except ratings and disputes:

- `GET /me/loans` (`role=borrower|owner`, `status` group `open|cancelled` or exact,
  paginated) and `GET /loans/:id` (participant only, `actions` computed server-side)
  return the same field names the frontend sandbox used, so the M3 web switch needs no
  contract changes.
- `POST /loans/:id/payment` (borrower, `awaiting_payment`, before deadline) creates the
  pending payment row with snapshotted `amount_irr`, `fund_share_irr`,
  `platform_share_irr` from settings `participation_amount_irr` (200000) and
  `fund_share_percent` (75). `GET /payments/callback?trackId=` verifies with the provider,
  is idempotent by `track_id` (replays short-circuit), writes the append-only
  `fund_ledger`/`platform_ledger` rows and the `loan_events` row in one transaction, then
  307-redirects to `<APP_URL>/payment/result?status=paid|failed&loan=<id>`.
- Handover/return start+confirm: codes are HMAC-SHA256 with `code_pepper`, TTL 600 s,
  max 5 attempts, 120 s cooldown and a per-hour cap from settings; a failed or expired
  attempt is persisted (attempt counter/consumed state committed even though the
  transition returns an error). Confirm returns `{status,due_date|returned_at}`.
- `POST /loans/:id/cancel` refunds only while `payment.status=paid` and
  `handover_confirmed_at IS NULL`, reversing both ledger entries exactly and marking
  `refund_status=processing|completed`; after handover it fails with REQ_005.
- Renewal (`renew`, `approve`, `reject`) and `POST|DELETE /loans/:id/share-phone` are
  implemented as documented; `DELETE` returns 204.
- Background `jobs::run_once` (startup + tick): purge OTP challenges → payment
  reconciliation (verify pending sessions older than 15 min, mark failed after 2 h as
  `session_expired`) → expire unpaid loans at deadline (skipping loans whose payment is
  still pending, releasing the book and notifying both sides) → expire stale `pending`
  requests (48 h) → due/overdue reminders (due-2, due-day, overdue-3, overdue-7) →
  refund retry. Reminders and expiries are idempotent via `loan_events.event_key`.
- `POST /payments/mock/complete` (test env + mock provider only) completes/fails a
  pending payment without a gateway so the whole flow is testable offline.

Ratings (M4, 2026-12-08): `POST /loans/:id/ratings` is implemented — participant only
(404 for others), `completed` loans only (RATE_001), once per (loan, rater) (RATE_002,
enforced by service check plus the `UNIQUE(loan_id, rater_id)` constraint), within
settings `rating_window_days` of `returned_at` (RATE_003), `stars` validated 1–5 and
optional `comment` trimmed to ≤500 chars (RATE_004; out-of-range `stars` is
VALIDATION_001). Returns 201 with `{id, loan_id, ratee_id, stars, comment, created_at}`,
writes a `rating_received` notification for the ratee, and feeds the public profile
stats (`avg_rating`, `rating_count`) and last-5 visible comments (hidden ratings are
excluded). Ratings are immutable; only moderation hide (admin, M4 pending) changes
visibility.

M4 not yet implemented: disputes (§5/§8), admin business APIs (§8), catalog review
(ADR-036, planned endpoints above), and real Zibal/Melipayamak credentials (adapters
exist; mock providers remain the active path until `.env` holds sandbox keys).

Local/test-only helper (never enabled in staging or production): `GET /test/last-code?phone=`
returns `{ "code": "<6 digits>" }` for the latest mock-SMS OTP; it requires the constant-time
`x-test-secret` header and is only mounted when `APP_ENV` is `local` or `test`.

Known gaps (no endpoint exists in the sandbox; UI is honest about it):

- G-01: `GET /cities`, `GET /categories` — **implemented in the backend** (§2.1); the
  frontend sandbox still reads them from its mock store until the M2 frontend switch.
- G-02: account deactivation and session listing (`/me/sessions`) — profile shows a
  disabled control with a support note.
- G-03: moderation console (`/admin/messages/:id/hide`, `/admin/ratings/:id/hide`) —
  not implemented; no page in the confirmed 44-page set.
- Admin full phone reveal with audit entry — admins see masked phones only.
