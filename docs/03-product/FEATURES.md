# Features (MVP) — Detailed Specifications

Each feature lists: purpose, actors, preconditions, flow, rules (binding), errors, and
acceptance IDs. IDs map to `10-testing/ACCEPTANCE_CRITERIA.md` (AC-xxx) and
`10-testing/TEST_CASES.md` (TC-xxx).

Statuses are in `13-status` unless noted. Money is IRR; UI shows Toman.

---

## F-01 Authentication (phone OTP) — P0

**Purpose:** Identify users by verified mobile number.
**Actors:** Visitor, member.
**Flow:**
1. `POST /auth/otp/request {phone}` → normalize `09xxxxxxxxx`; rate-limit.
2. Create `otp_challenges` row (hash, TTL 120s, attempts 0); send OTP SMS.
3. `POST /auth/otp/verify {challenge_id, code}` → constant-time compare.
4. On success: create user if new (status `pending_profile`), create `user_sessions`
   + tokens; set cookies; return `{user, onboarded: bool}`.
5. Refresh via `POST /auth/refresh`; logout revokes session row and clears cookies.

**Rules:**
- One account per normalized phone; suspended accounts cannot log in (403 AUTH_006).
- Max 5 verify attempts per challenge; then challenge invalid.
- Resend allowed after 60s; max 5 sends/hour/phone; max 20 auth requests/min/IP.
- New user must complete profile (F-02) before any lending action.
- Admin login uses the same OTP flow but requires a row in `admin_users`.

**Errors:** `AUTH_001` invalid phone, `AUTH_002` code expired, `AUTH_003` wrong code,
`AUTH_004` too many attempts, `AUTH_005` rate limited, `AUTH_006` account suspended,
`AUTH_007` session expired/invalid.

**Acceptance:** AC-01, AC-02, AC-03.

---

## F-02 Profile — P0

**Purpose:** Minimal identity and public trust card.
**Fields:** display_name (2–40, required after first login), avatar (optional, ≤5MB),
city (required, default Tehran), bio (optional ≤200, TBD by OQ-20).
**Flow:** GET/PATCH `/me`; POST `/me/avatar`. Public view `GET /users/:id` exposes
display_name, avatar, city, joined month, stats, rating summary — never phone/email.
**Rules:**
- Display name uniqueness not required; moderation can rename.
- Avatar stored in public bucket with random UUID key; old object deleted on replace.
- Account status: `pending_profile` → `active` → `suspended` (admin) / `deactivated` (user).
- Deactivation blocked with non-terminal loans; after deactivation anonymize profile,
  block login, retain financial records (OQ-09).

**Errors:** `PROFILE_001` invalid name, `PROFILE_002` invalid image, `PROFILE_003`
deactivation blocked.

**Acceptance:** AC-04.

---

## F-03 Book listing — P0

**Purpose:** Publish a physical copy for lending.
**Fields:** title (1–200), author (1–120), translator (optional, ≤120), publisher
(optional, ≤120), isbn (optional, validated ISBN-13; ISBN-10 accepted and converted),
category_id (seeded), condition enum
(`new|good|fair|damaged`), city_id, description (≤1000), estimated_value_irr (optional,
1,000–500,000,000), duration_days ∈ {15,30}, images (1–3).
**Catalog suggestions (ADR-033):** while typing title/author/translator/publisher the
form offers optional suggestions from the in-system catalog (`/references/*`), which
grows organically from listed books; selecting is never required — any free text is
accepted, so members can list books that exist nowhere in the catalog.
**Flow:** POST `/books` → status `active`; images uploaded via multipart or presigned flow
(implementation detail) and validated by magic bytes, ≤5MB, JPEG/PNG/WebP; one marked
`is_cover`.
**Rules:**
- Owner may edit any field except while an active loan exists on the book.
- Pause (`status=paused`) hides from search; cannot pause if a non-terminal loan exists.
- Delete = soft `removed`; blocked with any non-terminal loan; keeps loan history.
- Max 30 active listings per user (anti-spam).
- Duration is fixed per listing; renewal adds 15 days.

**Errors:** `BOOK_001` validation, `BOOK_002` image invalid, `BOOK_003` too many images,
`BOOK_004` listing busy, `BOOK_005` limit reached.

**Acceptance:** AC-05, AC-06.

---

## F-04 Search and browse — P0

**Purpose:** Find available books nearby.
**Endpoint:** `GET /books?q=&category_id=&city_id=&condition=&sort=newest&page=&limit=`.
**Rules:**
- Only `status=active` and not `on_loan`-blocked listings appear (book is visible while a
  loan is active? No — exclude books with non-terminal loans from availability results;
  detail page still loads with "currently borrowed" state).
- Default city: Tehran; if omitted, returns all active cities (MVP: Tehran only).
- Title/author/translator/publisher match: normalize Persian (ي→ی، ك→ک، remove
  diacritics, casefold), trigram index; pagination 20/page, max 50.
- Empty query + filters = category browse; sort newest by `created_at`.
- Response includes: id, title, author, cover thumb URL, condition, city, owner display
  name, stats snippet, created_at.

**Errors:** `BOOK_006` invalid filter.

**Acceptance:** AC-07.

---

## F-05 Book detail (public, SEO) — P0

**Purpose:** Decide whether to request; shareable page.
**Fields shown:** all listing data, photos, owner public card (stats, rating), fee notice
(“20,000 T participation, refundable before handover”), availability state (available /
awaiting payment / on loan / paused), similar books (same category, 4 items).
**Rules:** Server-rendered, indexable, canonical URL `/books/:id`, JSON-LD `Book` schema;
phone never rendered; if not active, page shows unavailable and no request button.

**Acceptance:** AC-08.

---

## F-06 Request creation/cancellation — P0

**Purpose:** Express intent to borrow.
**Flow:** `POST /books/:id/requests` → validate book active, requester ≠ owner, requester
non-terminal loans < 2, no existing pending request by me for this book → create
`pending`, expires in 48h, open conversation (F-18), notify owner.
`POST /requests/:id/cancel` (borrower, while pending/accepted-unpaid) → `cancelled`.
**Rules:**
- One pending request per (borrower, book) at a time.
- Request does not reserve the book; first acceptance wins.
- After owner decision, borrower can still cancel while `awaiting_payment`.

**Errors:** `REQ_001` book unavailable, `REQ_002` own book, `REQ_003` limit reached,
`REQ_004` duplicate request, `REQ_005` not allowed in state.

**Acceptance:** AC-09.

---

## F-07 Accept / reject — P0

**Purpose:** Owner chooses the borrower.
**Flow:** `POST /requests/:id/accept` (owner only, request pending) → transaction:
1. Verify book has no non-terminal loan.
2. Create `loans` row: status `awaiting_payment`, amount snapshot from settings (200,000
   IRR), payment deadline = now + 24h, duration from book, borrower/owner snapshot.
3. Set request `accepted`; expire all other pending requests for that book.
4. Create payment intent row `pending`; notify borrower (SMS optional, in-app required).
`POST /requests/:id/reject` → request `rejected`, notify borrower.

**Rules:** Accept/reject only while `pending`; idempotent duplicate calls return current
state (409 `REQ_006`). Owner cannot accept their own request (impossible by design).

**Acceptance:** AC-10.

---

## F-08 Payment (Zibal) — P0

**Purpose:** Collect 20,000 T participation fee.
**Flow:**
1. `POST /loans/:id/payment` (borrower, status `awaiting_payment`, within deadline) →
   create/refresh `payments` row (`pending`), call Zibal request → return redirect URL.
2. User returns to `GET /payments/callback?trackId=...`; server calls Zibal **verify**
   exactly once per trackId (idempotent).
3. Success → payment `paid`; loan → `awaiting_handover`; write ledger entries
   (fund/platform split snapshot); notify both.
4. Failure/cancel → payment `failed|cancelled`; loan stays `awaiting_payment` until
   deadline; borrower may retry (new attempt row, one active attempt at a time).
**Rules:**
- Amount comes from settings at acceptance; snapshot on the loan.
- Never trust callback query params for success — verify server-side.
- Callback and retry are idempotent by provider `track_id`; duplicate verify returns
  stored result.
- `PAYMENT_TIMEOUT`: after deadline, job sets loan `expired`, releases book, marks pending
  payments `cancelled`.
- Provider timeout → payment stays `pending`; reconciliation job re-verifies after 5 min.
- Fee split: fund = round(amount × fund_share%/100); platform = amount − fund; both ledger
  entries atomic with payment success.

**Errors:** `PAY_001` deadline passed, `PAY_002` already paid, `PAY_003` provider error,
`PAY_004` verify failed, `PAY_005` wrong state.

**Acceptance:** AC-11, AC-12.

---

## F-09 Handover code — P0

**Purpose:** Prove physical delivery to the right person.
**Flow:**
1. Owner opens confirm-handover → `POST /loans/:id/handover/start` → generate 6-digit
   code, store HMAC, send SMS to **borrower**; code active 10 min. Resend obeys cooldown.
2. Owner enters code → `POST /loans/:id/handover/confirm {code}`.
3. Correct → loan `active`, `handover_confirmed_at`, `due_date = handover + duration`;
   code consumed; notify both (in-app).
**Rules:**
- Only owner can start/confirm; only `awaiting_handover` and paid.
- 5 wrong attempts invalidate the code; new code requires start again after cooldown.
- Only one active code per loan/purpose; starting again replaces and invalidates previous.
- Plaintext code never stored/logged; SMS is the only plaintext delivery.
- After confirmation, fee becomes non-refundable.

**Errors:** `CODE_001` wrong code, `CODE_002` expired, `CODE_003` attempts exceeded,
`CODE_004` cooldown, `CODE_005` wrong state/role.

**Acceptance:** AC-13, AC-14.

---

## F-10 Active loan — P0

**Purpose:** Both sides know custody, due date, and next action.
**Display:** book card, counterparty card, status badge, handover date, due date (Jalali),
countdown, overdue days, timeline of events, actions (renew, return, dispute, chat).
**Rules:**
- `overdue` is derived when `status=active` and `due_date < today`.
- Owner sees “waiting for borrower’s code”; borrower sees “code sent to owner”.
- All timestamps stored UTC; rendered Asia/Tehran.

**Acceptance:** AC-15.

---

## F-11 Return — P0

**Purpose:** Close custody trustfully.
**Flow:** `POST /loans/:id/return/start` (borrower) → code SMS to **owner** →
`POST /loans/:id/return/confirm {code}` (borrower) → loan `completed`, `returned_at`,
stats update (on-time vs late), ratings unlocked, notifications.
**Rules:** Only borrower starts/confirms; only `active` (incl. overdue); same code rules
as F-09.

**Acceptance:** AC-16.

---

## F-12 Renewal — P1

**Purpose:** Extend once with owner consent.
**Flow:** Borrower requests while `active` and before due date → owner approves/rejects →
approve adds 15 days to `due_date`, `renewal_count+1` (max 1).
**Rules:** One request at a time; owner can approve only once per loan; no renewal while
overdue? Allow until 3 days overdue to reduce friction; after that, dispute path only.
(Fallback documented; see OQ.)

**Errors:** `RENEW_001` limit reached, `RENEW_002` not allowed in state, `RENEW_003` not
counterparty.

**Acceptance:** AC-17.

---

## F-13 Automation jobs — P0

| Job | Cadence | Effect |
|---|---|---|
| expire_requests | 1 min | pending requests past 48h → `expired`; notify both. |
| expire_payments | 1 min | `awaiting_payment` past deadline → loan `expired`, book released, payments `cancelled`; notify. |
| reminders | 1 min | active loans: D-2, D0, D+3, D+7 (once each) SMS + in-app; idempotent via `loan_events` marker. |
| refund_retry | 5 min | `refunds` in `pending|processing` older than 5 min → retry verify/refund; 3 attempts → `manual_required` + admin notification. |
| payment_reconcile | 5 min | `pending` payments older than 5 min → verify by trackId. |

**Rules:** Jobs use DB advisory locks or `SELECT … FOR UPDATE SKIP LOCKED`; each action
records `loan_events`; jobs never run twice for the same marker.

**Acceptance:** AC-18, AC-19.

---

## F-14 Refund — P0

**Purpose:** Fairness when delivery never happens.
**Trigger:** cancellation by either party while paid and before handover confirmation;
loan expiry after payment is impossible by design (payment is after acceptance and expiry
only applies unpaid), but admin cancellation also allows refund.
**Flow:** create `refunds` row (`pending`) → call provider refund (or mock) → on success:
payment `refunded`, reverse fund and platform ledger entries, loan `cancelled`, notify.
**Rules:** Full amount only; exactly one refund per payment; idempotent by payment_id;
failure → retry queue → `manual_required`; admin can mark manual refund completed with note.
**Errors:** `REFUND_001` not refundable (handover confirmed), `REFUND_002` already refunded,
`REFUND_003` provider failure.

**Acceptance:** AC-20.

---

## F-15 Ratings — P0

**Purpose:** Build trust signals.
**Flow:** After `completed`, either party → `POST /loans/:id/ratings {stars 1–5, comment?}`
within 30 days; one per (loan, rater).
**Rules:**
- Comment ≤500 chars; plain text; prohibited content removable by admin (`hidden`).
- Public profile shows average (1 decimal), count, and last 5 visible comments.
- Ratings do not change account status automatically.
- Ratings are immutable except moderation hide.
- Cannot rate before completion or yourself (impossible by design).

**Errors:** `RATE_001` not completed, `RATE_002` already rated, `RATE_003` window passed,
`RATE_004` invalid content.

**Acceptance:** AC-21.

---

## F-16 Disputes — P0

**Purpose:** Structured recourse for damage/loss.
**Fields:** loan_id, opened_by, type (`damage|loss|other`), description (20–1500),
evidence (0–5 images, private bucket), status (`open|under_review|resolved_no_action|
resolved_compensated|closed`), decision_note, compensation_amount_irr, decided_by,
decided_at.
**Flow:** `POST /loans/:id/disputes` (participant, active/overdue/≤7d after completion) →
notify counterparty + reviewers. Reviewer/admin takes case (`under_review`), can request
info via chat, then decides:
- no action → `resolved_no_action`;
- compensation → `resolved_compensated`, amount ≤ cap, record fund payout entry, mark
  manual payment completed by admin.
**Rules:**
- One open dispute per loan at a time; multiple sequential allowed.
- Compensation only by admin role (not support, not reviewer alone? Reviewer may decide;
  finance entry requires admin — documented: decision by reviewer, payout recording by admin).
- Evidence accessible to participants + reviewers/admin only, via signed URLs.
- Decision is final in MVP; no appeal workflow (support handles exceptional cases).
- Dispute outcome recorded on loan/statistics; no automatic suspension.

**Errors:** `DISP_001` not participant, `DISP_002` window closed, `DISP_003` duplicate
open, `DISP_004` amount over cap, `DISP_005` invalid evidence.

**Acceptance:** AC-22, AC-23.

---

## F-17 Notifications — P0

**Types (in-app):** request_received, request_accepted, request_rejected, request_expired,
payment_succeeded, payment_failed, handover_confirmed, return_confirmed, renewal_requested,
renewal_approved, renewal_rejected, due_soon, due_today, overdue, dispute_opened,
dispute_decided, rating_received, message_received, account_suspended, refund_completed.
**SMS:** OTP, handover code, return code, due D-2, due D0, overdue D+3, D+7 (templates
per ADR-020).
**Rules:** In-app list paginated, unread badge, mark-read; no email in MVP; each SMS send
logged in `sms_logs` with status and cost (if provided).

**Acceptance:** AC-24.

---

## F-18 Chat — P0

**Purpose:** Coordinate within the loan context.
**Rules:** One conversation per request, created at request time; participants only;
text 1–2000 chars; no attachments; messages immutable (no edit/delete; report only);
conversation read-only after request rejected/cancelled/completed? (Completed: read-only
after 30 days — simpler: stays readable; sending disabled unless loan active/awaiting).
**Realtime:** WS `/ws/conversations/:id` authenticated by cookie + participant check;
event `message.created`; REST fallback `GET /conversations/:id/messages?before_id=&limit=`.
**Moderation:** `POST /messages/:id/report` → support queue; support can view reported
messages + surrounding context (audited).

**Acceptance:** AC-25, AC-26.

---

## F-19 Admin panel — P0

**Roles:** admin (all), support (read-only ops; no finance/settings), dispute_reviewer
(disputes + read-only elsewhere).
**Capabilities:**
- Users: search by phone/name/id, view profile, stats, loans; suspend/unsuspend (reason).
- Books: search, view, hide (moderation), view owner.
- Loans: search by id/phone/book, full timeline, payment/refund state, force-cancel with
  reason (triggers refund if applicable, audited).
- Disputes: queue, filters, evidence viewer, decision form.
- Ratings: hide/show with reason.
- Settings: participation amount, split %, cap, deadlines, limits, durations, windows.
- Ledgers: fund/platform views with filters and CSV export (admin only).
- Audit log: filter by actor/action/target/date.
- SMS log: status per send.
**Rules:** All mutations require role + reason where applicable; every mutation writes
`admin_audit_log`; support cannot access ledger endpoints (403).

**Acceptance:** AC-27, AC-28.

---

## F-20 Ledgers and settings — P0

**Fund ledger entry types:** `contribution_in`, `refund_reversal`, `compensation_out`,
`adjustment`.
**Platform ledger types:** `commission_in`, `refund_reversal`, `adjustment`.
**Rules:** Append-only; amounts signed; balance = SUM(amount); reversal copies original
amount with opposite sign and references original entry; settings changes versioned in
audit log; validation ranges enforced.
**Settings keys:** participation_amount_irr (10,000–5,000,000), fund_share_percent (0–100),
compensation_cap_irr (100,000–100,000,000), payment_deadline_hours (1–72),
request_expiry_hours (1–168), active_loans_limit (1–10), renewal_days (1–90),
renewal_max_count (fixed at 1 in MVP; see ADR-024), dispute_window_days (0–30),
rating_window_days (0–90),
max_book_images, max_active_listings, code/OTP params (read-only in UI).

**Acceptance:** AC-29, AC-30.

---

## F-21 Phone sharing — P0

**Flow:** After acceptance, `POST /loans/:id/share-phone` sets a per-loan share flag for
the caller; counterparty then sees the caller's phone in loan detail. Revoke allowed.
**Rules:** Never public; never in chat automatically; access logged; both parties may
share independently.

**Acceptance:** AC-31.

---

## F-22 Audit log — P0

**Events:** admin login, user suspend/unsuspend, book hide/unhide/remove, loan force-cancel,
dispute decision, rating hide, settings change, manual refund mark, ledger adjustment,
phone access by support.
**Fields:** id, actor_admin_id, action, target_type, target_id, before_json, after_json,
reason, ip, user_agent, created_at.
**Rules:** Read-only via API; retained ≥1 year; support can view own actions only? (Admin
only in MVP.)

**Acceptance:** AC-32.

---

## Feature Dependency Graph

```
F-01 → F-02 → F-03 → F-04/F-05 → F-06 → F-07 → F-08 → F-09 → F-10 → F-11
                                          │                    ├→ F-12
                                          ├→ F-14               ├→ F-16
                                          └→ F-13               └→ F-15
F-06 → F-18;  F-09/F-11/F-13 → F-17;  F-19 ← F-20, F-22;  F-07 → F-21
```
