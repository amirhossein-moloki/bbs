# Acceptance Criteria

Each AC is a release gate. Format: Given / When / Then plus verification notes.
Feature references: `03-product/FEATURES.md`.

## AC-01 — OTP signup/login (happy)
Given a visitor with an unregistered valid phone,
when they request and correctly enter the OTP within 2 minutes,
then a `pending_profile` account exists, cookies are set, and onboarding is shown.
**Verify:** TC-01.

## AC-02 — OTP failure handling
Given an OTP challenge, when the code is wrong 5 times or TTL passes,
then the challenge is invalid, no session is issued, and the user can request a new code
after the cooldown; rate limits return 429.
**Verify:** TC-02, TC-03, TC-04.

## AC-03 — Session lifecycle
Given a logged-in user, when the access token expires,
then refresh rotates both tokens silently; reusing an old refresh token revokes the session;
logout clears cookies and revocation is immediate.
**Verify:** TC-05, TC-06, TC-07.

## AC-04 — Profile gate and public privacy
Given a new user, when they attempt to create a request or listing without display name/city,
then the action is rejected; public profiles never include phone; deactivation is blocked
with non-terminal loans and anonymizes the profile when allowed.
**Verify:** TC-08, TC-09; deactivation via manual check.

## AC-05 — Create listing
Given an active user, when they submit a valid book with 1–3 images,
then the listing is `active`, appears in search, and the first image is cover.
Images >5 MB or wrong MIME are rejected; a 4th image is rejected.
**Verify:** TC-10, TC-11, TC-12.

## AC-06 — Listing lifecycle guards
Given a book with a non-terminal loan, when the owner tries to edit terms, pause, or remove,
then the action is rejected with BOOK_004; otherwise pause/remove works and removes it from
search while detail shows the state.
**Verify:** TC-13, TC-14.

## AC-07 — Search and filters
Given Persian text with Arabic characters (ي/ك), when searched, matching is equivalent to
Persian forms; city/category/condition filters and pagination work; limit >50 is rejected.
**Verify:** TC-15, TC-16.

## AC-08 — Public book detail
Given an active or borrowed book, the page is server-rendered with SEO metadata and JSON-LD,
shows availability, never displays a phone number, and offers request CTA only when available.
**Verify:** TC-17.

## AC-09 — Request rules
Given an available book, when a borrower without a pending request and under the 2-loan
limit requests it, a `pending` request with 48h expiry and conversation is created.
Duplicate requests, own-book requests, and limit violations are rejected.
**Verify:** TC-18, TC-19, TC-20, TC-21.

## AC-10 — Accept/reject atomicity
Given a pending request, when the owner accepts it,
then one loan is created in `awaiting_payment` with 24h deadline and fee snapshot,
and all other pending requests for that book become `expired` in the same transaction.
Reject closes only that request.
**Verify:** TC-23, TC-24, plus concurrency test.

## AC-11 — Payment success
Given a loan in `awaiting_payment`, when the borrower pays and the provider verify succeeds,
then the payment is `paid` exactly once, the loan becomes `awaiting_handover`, and fund and
platform ledger entries equal the snapshot split and sum to the amount.
**Verify:** TC-25.

## AC-12 — Payment failure and idempotency
Given a payment attempt, when it fails/cancels, the loan stays `awaiting_payment` until the
24h deadline then expires; duplicate provider callbacks produce no second ledger entry;
payment after deadline is rejected.
**Verify:** TC-26, TC-27, TC-28.

## AC-13 — Handover confirmation
Given a paid loan in `awaiting_handover`, when the owner starts handover,
a 6-digit code is sent to the borrower only; the owner entering the correct code sets the
loan to `active` with due date; borrower cannot confirm; wrong entries count down from 5.
**Verify:** TC-29, TC-30, TC-31.

## AC-14 — Handover state guards
Given any state other than `awaiting_handover`, handover endpoints return CODE_005;
after successful handover the participation fee is non-refundable (REFUND_001).
**Verify:** TC-31, TC-37.

## AC-15 — Loan detail
Given an active loan, both parties see book, counterparty, status, handover date and Jalali
due date; when the due date passes the loan shows overdue with days late.
**Verify:** TC-32 (partial), manual UI check.

## AC-16 — Return confirmation
Given an active/overdue loan, when the borrower starts return (code to owner) and enters the
correct code, the loan becomes `completed` with `returned_at`, stats update (on-time/late),
and ratings unlock; the owner cannot confirm.
**Verify:** TC-32, TC-33.

## AC-17 — Renewal
Given an active loan without prior renewal, the borrower requests and the owner approves,
the due date extends 15 days once; a second renewal is rejected; only the owner can approve.
**Verify:** TC-34.

## AC-18 — Expiry automation
Given a pending request older than 48h or an unpaid loan past deadline,
the job marks it expired, releases the book, and notifies both parties exactly once.
**Verify:** TC-39.

## AC-19 — Reminder automation
Given an active loan, reminders fire at D-2, D0, D+3, D+7 once each (SMS + in-app);
re-running the job does not duplicate sends.
**Verify:** TC-38.

## AC-20 — Refunds
Given a paid loan before handover, when either party cancels, a full refund is created,
ledger entries are reversed, and the loan is `cancelled`; refund is idempotent per payment;
provider failure goes to retry then `manual_required` with admin visibility; refunds after
handover are rejected.
**Verify:** TC-35, TC-36, TC-37.

## AC-21 — Ratings
Given a completed loan, each participant can submit one 1–5 star rating with ≤500-char
comment within 30 days; before completion or outside the window is rejected; public profile
shows average and count; admin can hide a rating.
**Verify:** TC-40, TC-41.

## AC-22 — Disputes
Given an active/overdue loan or one completed ≤7 days ago, a participant can open one
dispute at a time with ≤5 private evidence images; others cannot see the case (404);
window and duplicate rules enforced.
**Verify:** TC-42, TC-43, TC-44.

## AC-23 — Dispute decisions
Given an open dispute, a dispute reviewer or admin sets `under_review` and decides
`no_action` or `compensate` with a note; amount > cap is rejected with DISP_004;
compensation is recorded as a fund outflow by an admin only.
**Verify:** TC-45, TC-46.

## AC-24 — Notifications
Given lifecycle events, in-app notifications are created for both affected parties;
SMS is sent only for OTP, custody codes, and due/overdue reminders; SMS failures are logged
and do not break the flow; unread count and mark-read work.
**Verify:** TC-47.

## AC-25 — Chat
Given a request, both participants get one conversation; messages arrive in real time via WS
and are retrievable via REST; non-participants get 404/403; fallback polling recovers
messages after a WS drop.
**Verify:** TC-48, TC-49.

## AC-26 — Chat lifecycle/moderation
Given a rejected/cancelled/closed loan conversation, sending is disabled but history is
readable; a participant can report a message; support sees only reported context, audited.
**Verify:** TC-50.

## AC-27 — Admin role matrix
Given each admin role, allowed endpoints succeed and disallowed ones return 403 with audit;
support has no ledger/settings access; non-admin phone cannot obtain an admin session.
**Verify:** TC-51.

## AC-28 — Admin operations
Given an admin, suspending a user blocks new actions while preserving existing obligations;
force-cancel applies refund rules; every mutation writes an audit entry with reason.
**Verify:** TC-52, TC-56.

## AC-29 — Settings
Given an admin, updating settings within ranges succeeds and is audited with before/after;
out-of-range values are rejected; new payments use new values while old payments keep
snapshots.
**Verify:** TC-53.

## AC-30 — Ledgers
Given fund/platform ledger data, entries are append-only (no update/delete endpoints),
balances equal SUM(amount), CSV export works for admins, and adjustments require a note.
**Verify:** TC-54.

## AC-31 — Phone sharing
Given an accepted loan, a participant can share/revoke their phone per loan; it appears only
to the counterparty; before acceptance sharing is rejected; access is logged.
**Verify:** TC-55.

## AC-32 — Audit log
Given admin mutations (login, suspend, hide, force-cancel, decision, settings, adjustment,
payout), each produces an audit row with actor, action, target, before/after where relevant,
reason, and IP hash; the log is read-only via API.
**Verify:** TC-56.
