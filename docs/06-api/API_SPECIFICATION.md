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
200 → sets cookies; `{ "user": { "id","display_name","city_id","status" }, "onboarded": false }`
Errors: AUTH_002/003/004/006.

### POST `/auth/refresh`
No body; refresh cookie required. 200 rotates cookies.
Errors: AUTH_007.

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
`{ "display_name":"...", "city_id":1, "bio":"..." }` → 200 profile.
Errors: PROFILE_001.

### POST `/me/avatar`
`multipart/form-data` field `file`. 200 `{ "avatar_url": "..." }`. Errors: PROFILE_002, UPLOAD_001.

### GET `/users/:id` (public)
Display name, city, avatar, `joined_at` (month), stats, rating summary, recent visible
ratings (last 5). No phone. 404 NOT_FOUND_001.

## 3. Books

### GET `/books`
Query: `q`, `category_id`, `city_id`, `condition`, `owner_id`, `sort=newest`, `page`, `limit`.
200:
```json
{ "data":[{ "id":"...", "title":"...", "author":"...", "cover_url":"...",
  "condition":"good", "city":{"id":1,"name_fa":"تهران"},
  "duration_days":15, "owner":{"id":"...","display_name":"رضا","avg_rating":4.5},
  "created_at":"..." }],
  "meta":{ "page":1,"limit":20,"total":42,"has_next":true } }
```
Only `status=active` and not currently on loan (unless `owner_id` self query).

### GET `/books/:id`
200 full listing + `availability` (`available|awaiting_payment|on_loan|paused|removed`),
`is_owner`, `my_pending_request`, images (cover first), owner public card, similar (4).
404 BOOK_007.

### POST `/books`
```json
{ "title":"...", "author":"...", "category_id":5, "condition":"good",
  "city_id":1, "description":"...", "estimated_value_irr":3000000, "duration_days":15 }
```
201 → book. Errors: BOOK_001/005, VALIDATION_001.

### PATCH `/books/:id`
Partial update; same fields + `status` (`active|paused`). Owner only. Errors: BOOK_004, AUTHZ_001.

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
Filters `status`, paginated; items include book summary, counterparty public summary,
timestamps, resulting `loan_id` if any.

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
Participant only. Includes timeline (loan_events), payment summary (no provider internals),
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
200 `{ "status":"cancelled", "refund_status":"processing|none" }`.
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
- `GET /admin/users?q=&status=&page=` — search by phone/name/id (phone masked in list).
- `GET /admin/users/:id` — full profile, phone (masked for support), stats, loans.
- `POST /admin/users/:id/suspend` — `{ "reason": "..." }` (admin only).
- `POST /admin/users/:id/unsuspend` — admin only.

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

Implementers should maintain `docs/06-api/openapi.yaml` generated from code annotations
(utoipa) once backend scaffolding exists; this document is the normative contract until then.
