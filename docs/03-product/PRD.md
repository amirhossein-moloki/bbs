# Product Requirements Document (PRD) — BSS MVP

Version 1.0 · Status: Approved for implementation · Owner: Product

## 1. Problem Statement

People own books they no longer use, and readers want books they cannot easily afford or
find. There is no trusted, organized, local channel to connect them. Strangers will not hand
over physical property without verification and recourse.

## 2. Goals

- G1 Enable discovery and lending of physical books within a city.
- G2 Provide a verifiable custody chain for every loan.
- G3 Make the first loan completable in under 5 minutes of app interaction.
- G4 Establish a funded, capped compensation mechanism.
- G5 Keep operations lean enough for one person + AI agents to run.

## 3. Non-Goals (MVP)

Paid lending; shipping; native apps; AI/recommendations; maps/radius; social feed;
multi-city; automated compensation payouts; wallets.

## 4. Target Users

Borrowers, owners (often the same person), support agents, dispute reviewers, admins.
See `02-business/USER_PERSONAS.md`.

## 5. Assumptions and Dependencies

- Zibal merchant account exists (confirmed) with a usable callback URL and refund API.
- Melipayamak patterns exist for OTP, handover code, return code, due reminders.
- Iranian VPS reachable; domain available later (OQ-01).
- Legal review of fund/T&C is a launch gate, not a build gate.
- Pilot city: Tehran; listings and users seeded by community partners.

## 6. MVP Scope

### 6.1 Must-Have (P0)

| # | Capability | Feature IDs |
|---|---|---|
| 1 | Phone OTP signup/login, profile completion | F-01, F-02 |
| 2 | Book listing with photos, condition, category, duration | F-03 |
| 3 | Browse, search, filter by city/category, book detail | F-04, F-05 |
| 4 | Lending request create/cancel; owner accept/reject; auto-close others | F-06, F-07 |
| 5 | 20,000 T payment via Zibal with 24h deadline | F-08 |
| 6 | Handover code custody confirmation | F-09 |
| 7 | Active loan view with due date and status | F-10 |
| 8 | Return code confirmation | F-11 |
| 9 | Automatic reminders, expiry, overdue detection | F-13 |
| 10 | Refund before handover | F-14 |
| 11 | Ratings (stars + text) | F-15 |
| 12 | Disputes with evidence + admin decision | F-16 |
| 13 | In-app notifications + critical SMS | F-17 |
| 14 | Loan-scoped chat | F-18 |
| 15 | Admin panel with 3 roles, settings, audits | F-19 |
| 16 | Fund + platform ledgers | F-20 |
| 17 | Phone sharing opt-in after acceptance | F-21 |

### 6.2 Should-Have (P1)

- Renewal (one 15-day extension) — F-12.
- Public profile pages with stats and ratings.
- CSV export of ledgers for finance.
- Basic dashboards (counts, payment/refund totals).

### 6.3 Won't-Have (v1)

Paid lending, payouts, withdrawals, delivery, recommendation, multi-language, PWA push,
image OCR, neighborhood filters.

## 7. User Stories (with acceptance)

### US-01 Onboarding
As a reader, I sign up with my phone and a display name.
- Given a valid Iranian mobile number, when I request an OTP, I receive a 6-digit SMS
  within 30 seconds (mock in sandbox).
- After verifying, a session cookie is set; I am asked for a display name (2–40 chars).
- I cannot create requests or listings until my profile is complete.
- 5 wrong OTP attempts lock the challenge; I can request a new code after cooldown.

### US-02 List a book
As an owner, I list a book with photos and terms.
- Required: title, author, category, condition, city, duration (15/30), ≥1 photo.
- Optional: description (≤1000), estimated value (informational), cover photo order.
- On save, the book is `active` and visible in search immediately.
- I can pause or remove my listing; removal is blocked while a loan is non-terminal.

### US-03 Discover and request
As a borrower, I search and request a book.
- I can filter by city (Tehran default), category, condition; sort by newest.
- Search matches title/author substring, case- and Arabic/Persian character-insensitive.
- The book page shows condition photos, owner public stats, duration, and the fee notice.
- I can send one pending request per book; my request expires in 48h.

### US-04 Accept/reject
As an owner, I accept one request.
- Accepting creates a loan in `awaiting_payment`, sets a 24h payment deadline, and expires
  all other pending requests for that book.
- Rejecting closes only that request with a notification.
- I see the borrower's public stats before accepting.

### US-05 Pay
As a borrower, I pay the participation fee.
- The payment screen shows: 20,000 T total, fund share and platform share, non-refundable
  after handover, refundable before handover.
- I am redirected to Zibal, then back; payment status is confirmed server-side via verify.
- Success → loan `awaiting_handover` and handover becomes available.
- Failure/cancel → I can retry until the 24h deadline; after it, the loan expires and the
  book is released.

### US-06 Handover
As an owner, I confirm the physical handover.
- I open "confirm handover"; a 6-digit code is sent to the borrower.
- I enter the code; correct entry → loan `active`, due date set, both parties notified.
- Wrong code 5 times → code invalidated; I can request a new code after cooldown.
- I cannot confirm without the borrower's code; the borrower cannot confirm.

### US-07 Return
As a borrower, I return the book and confirm.
- I open "return book"; a 6-digit code is sent to the owner.
- I enter the code; correct → loan `completed`, stats updated, ratings unlocked.
- The owner cannot confirm the return.

### US-08 Reminders and overdue
As a participant, I get timely reminders.
- SMS at D-2, D0; in-app at same times.
- SMS and in-app at D+3 and D+7 (overdue).
- The loan displays an overdue badge from the first day past due.

### US-09 Refund before handover
As a borrower, if the loan is cancelled before handover, I get my money back.
- Cancellation by either party while `awaiting_payment` or `awaiting_handover` (paid)
  triggers a full refund; ledger entries are reversed; I am notified.
- Refund is idempotent; failures enter a retry queue and then a manual queue.
- No refund once handover is confirmed.

### US-10 Ratings
As a participant, after completion I rate the other side.
- 1–5 stars + optional comment ≤500 chars, once per side per loan, within 30 days.
- Ratings are public on profiles with average and count; admin can hide content.

### US-11 Dispute
As a participant, I report damage/loss with evidence.
- I can open a dispute while active/overdue, or within 7 days after completion.
- I attach up to 5 images and a description (20–1500 chars).
- A dispute reviewer or admin decides: no action or compensation ≤ cap.
- Compensation is paid manually and recorded as a fund payout; both parties notified.

### US-12 Chat
As a participant, I coordinate in a loan-scoped chat.
- A conversation exists per loan request, visible to both parties only.
- Messages are text ≤2000 chars; delivery is real-time; history is paginated.
- After rejection/cancellation, the conversation becomes read-only.
- I can report a message for moderation.

### US-13 Phone sharing
As a participant, I optionally share my phone after acceptance.
- Sharing is per loan, explicit, and shows my number only to the counterparty.
- Default is not shared; I can share at any time after acceptance.

### US-14 Admin operations
As an admin, I run the platform.
- I can search users/books/loans, suspend users, hide books/ratings, read audit logs.
- I can change settings (fee, split, cap, deadlines, limits) with validation and audit.
- I can view fund/platform ledgers and record fund payouts.
- Support is read-only; dispute reviewers only handle disputes.

## 8. Key Screens

Landing, auth, onboarding, browse/search, book detail, new/edit book, requests (in/out),
loan detail (with timeline and codes), payment result, chat, notifications, public profile,
my books, disputes, admin dashboard/users/books/loans/disputes/settings/ledgers.
Full inventory: `07-design/PAGES.md`.

## 9. Functional Requirements Summary

Detailed, numbered requirements are in `03-product/SRS.md` (FR-xxx) and per-feature rules
in `03-product/FEATURES.md` (F-xxx). Every FR maps to a feature and at least one test case.

## 10. Non-Functional Requirements

| ID | Requirement |
|---|---|
| NFR-01 | P95 API latency < 300 ms for list/detail endpoints at 100 RPS; < 1 s for payment init. |
| NFR-02 | Responsive UI 360px–1440px; touch targets ≥ 44px; WCAG 2.1 AA color contrast. |
| NFR-03 | All money operations transactional and idempotent; zero double-charge on callback retry. |
| NFR-04 | OTP/codes hashed at rest; no plaintext in logs; rate-limited. |
| NFR-05 | 99.5% monthly availability target for pilot; `/healthz` monitored. |
| NFR-06 | Daily backups, 14-day retention, restore tested once before launch. |
| NFR-07 | Persian RTL, Jalali dates, Persian digits; no layout overflow at 320px. |
| NFR-08 | Admin actions audited with actor, target, before/after where applicable. |
| NFR-09 | Deployable via one `docker compose up -d` on a clean VPS; migrations run on boot. |
| NFR-10 | All external integrations switchable to `mock` for offline tests. |

## 11. Analytics Events (privacy-respecting, no PII)

`signup_completed`, `book_created`, `book_viewed`, `request_created`, `request_accepted`,
`payment_initiated`, `payment_succeeded`, `payment_failed`, `handover_confirmed`,
`return_confirmed`, `refund_completed`, `rating_submitted`, `dispute_opened`,
`dispute_decided`, `chat_message_sent`. Stored as counters/events without phone numbers.

## 12. Release Criteria

- All P0 features pass acceptance criteria and E2E flows (happy + failure paths).
- Security checklist complete; no plaintext codes in logs; authZ matrix verified.
- Payment sandbox E2E verified; refund failure path verified.
- Backups and restore tested; monitoring/alerts configured.
- Legal pages published; fund wording reviewed.
- Seed content (categories, Tehran city, settings) present.
- `PROGRESS.md` reflects 100% P0 tasks; `CHANGELOG.md` updated.

## 13. Metrics

See `01-project/PROJECT_OVERVIEW.md` §10. Instrument counters for each funnel step.
