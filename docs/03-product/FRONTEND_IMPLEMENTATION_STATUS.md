# Frontend Implementation Status

Date: 2026-12-08 · Scope: `web/` only · Data: in-memory sandbox mock (no Rust API, DB,
Zibal, Melipayamak, or WS server).

Status legend: **done** = route renders with real actions against the mock layer and all
documented states; **blocked** = UI exists but the underlying contract is missing.
Tests legend: DL = `tests/domain-lending.test.ts`, AU = `tests/auth.test.ts`,
AD = `tests/admin.test.ts`, FM = `tests/format.test.ts`, AF = `tests/auth-form.test.tsx`.
No Playwright/page-level E2E or automated axe suite exists yet.

## Public

| ID | Route | Status | Key components | Mock API | Tests | Limitations |
|---|---|---|---|---|---|---|
| PUB-01 | `/` | done | `site-header`, `site-footer`, book cards | `listPublicBooks` (RSC) | FM | Marketing copy is static; no CMS |
| PUB-02 | `/books` | done | `book-filters`, `book-card`, `pagination` | `GET /books` | DL, FM | Cities/categories are server-provided (G-01) |
| PUB-03 | `/books/[id]` | done | `book-gallery`, `fee-notice`, request button | `GET /books/:id`, `POST /books/:id/requests` | DL | — |
| PUB-04 | `/how-it-works` | done | `info-page` | static | — | Copy needs product sign-off |
| PUB-05 | `/terms` | done | `info-page` | static | — | Legal review pending (T-055) |
| PUB-06 | `/privacy` | done | `info-page` | static | — | Legal review pending (T-055) |
| PUB-07 | `/lending-rules` | done | `info-page` | static | — | Legal review pending (T-055) |
| PUB-08 | `/fund-rules` | done | `info-page` | static | — | Legal review pending (T-055) |
| TRUST-01 | `/users/[id]` | done | avatar, stats, rating list | `GET /users/:id` | — | Indexability still TBD (G-08) |

## Auth

| ID | Route | Status | Key components | Mock API | Tests | Limitations |
|---|---|---|---|---|---|---|
| AUTH-01 | `/auth` | done | `auth-form`, `code-input` | `POST /auth/otp/request`, `/verify` | AU, AF | Mock OTP `123456`; real SMS absent |
| AUTH-02 | `/onboarding` | done | `onboarding-form` | `PATCH /me` | AU | — |

## App

| ID | Route | Status | Key components | Mock API | Tests | Limitations |
|---|---|---|---|---|---|---|
| USR-01 | `/dashboard` | done | `stat`, `loan-card`, next actions | mock aggregates | DL | — |
| USR-02 | `/profile` | done | `profile-form` | `GET/PATCH /me`, `POST /me/avatar` | AU | Deactivation disabled; no session list (G-02) |
| USR-03 | `/notifications` | done | `notifications-list` | notifications endpoints | — | — |
| BOOK-01 | `/my-books` | done | `my-book-actions`, `book-card` | `GET /books?owner_id` | DL | — |
| BOOK-02 | `/books/new` | done | `book-form` | `POST /books` | — | Images are base64 data URLs in sandbox |
| BOOK-03 | `/books/[id]/edit` | done | `book-form` | `PATCH /books/:id`, image endpoints | — | Blocked state on active loan explained in UI |
| BOOK-04 | `/books/[id]/detail-owner` | done | owner view, actions | `GET /books/:id` | — | — |
| LOAN-01 | `/requests` | done | `request-card` | `GET /me/requests`, `/incoming-requests` | DL | — |
| LOAN-02 | `/requests/[id]` | done | `request-actions` | `GET /requests/:id`, accept/reject/cancel | DL | — |
| LOAN-03 | `/loans` | done | `loan-card` | `GET /me/loans` | DL | — |
| LOAN-04 | `/loans/[id]` | done | `loan-stepper`, `loan-timeline`, `loan-actions-panel`, `fee-notice` | payment, `/{handover|return}/start|confirm`, renew, `share-phone`, ratings, disputes | DL | Payment is mock; codes display never shown; WS n/a |
| MSG-01 | `/chats` | done | conversation list | `GET /conversations` | — | — |
| MSG-02 | `/chats/[id]` | done | `chat-thread`, `chat-transport` | `GET/POST /conversations/:id/messages`, report | — | Polling fallback; no WS server |
| TRUST-02 | `/disputes` | done | dispute list | `GET /me/disputes` | DL | — |
| TRUST-03 | `/disputes/[id]` | done | timeline, `evidence-uploader` | `GET /disputes/:id`, `POST /disputes/:id/evidence` | — | Evidence is JSON data URLs, not multipart |
| FIN-01 | `/payment/result` | done | server-verified state, retry | `GET /loans/:id` | DL | Outcome read from server, never query params |

## Admin

| ID | Route | Status | Key components | Mock API | Tests | Limitations |
|---|---|---|---|---|---|---|
| ADM-01 | `/admin/login` | done | `admin-auth-form` | admin OTP endpoints | AU | Mock OTP `123456` |
| ADM-02 | `/admin` | done | dashboard stats, queues | `GET /admin/dashboard` | AD | — |
| ADM-03 | `/admin/users` | done | filters, table | `GET /admin/users` | AD | Phones masked |
| ADM-04 | `/admin/users/[id]` | done | `admin-user-suspend-action`, stats | `GET /admin/users/:id`, suspend/unsuspend | AD | No audited full-phone reveal |
| ADM-05 | `/admin/books`, `/admin/books/[id]` | done | `admin-book-visibility-action` | list/detail/hide/unhide | AD | — |
| ADM-06 | `/admin/loans` | done | filters, overdue badge | `GET /admin/loans` | AD | — |
| ADM-07 | `/admin/loans/[id]` | done | `admin-loan-force-cancel`, payment shares | detail/force-cancel | AD | Refund applies only pre-handover |
| ADM-08 | `/admin/disputes` | done | queue, claim | `GET /admin/disputes`, claim | AD | — |
| ADM-09 | `/admin/disputes/[id]` | done | `admin-dispute-actions`, evidence | decision, `payout-record` | AD | Payout takes a reference only (sandbox) |
| ADM-10 | `/admin/settings` | done | `admin-settings-form` | `GET/PATCH /admin/settings` | AD | Toman UI ↔ IRR integers |
| ADM-11 | `/admin/ledgers/fund` | done | `ledger-view`, adjustment | list, `export.csv`, `ledgers/adjustment` | AD | Append-only enforced in UI copy |
| ADM-12 | `/admin/ledgers/platform` | done | `ledger-view`, adjustment | same as fund | AD | Capability-gated |
| ADM-13 | `/admin/audit-log` | done | filters, before/after | `GET /admin/audit` | AD | No CSV export (G-05) |
| ADM-14 | `/admin/sms-logs` | done | filters, masked phone | `GET /admin/sms-logs` | — | Message bodies/codes are never stored |

## System

| ID | Route | Status | Key components | Mock API | Tests | Limitations |
|---|---|---|---|---|---|---|
| SYS-01 | `/_not-found` | done | `not-found.tsx` | — | — | — |
| SYS-02 | `/forbidden` | done | `error-state` | — | — | — |
| SYS-03 | `/suspended` | done | blocking shell | — | AU | AUTH_006 redirect covered in AF |

## Sandbox-only routes (not product pages)

- `/design` — living design-system reference; `noindex`.
- `/payment/mock` — fake gateway; disabled with `BSS_DISABLE_MOCK_PAYMENTS=1`.

## Cross-cutting limitations

- No Rust backend: all endpoints are sandbox mocks; payment, SMS, upload storage, chat
  realtime, and jobs are not production integrations.
- No page-level E2E or axe automation; domain/auth/admin logic is unit-tested.
- G-01 reference endpoints, G-02 deactivation/sessions, G-03 moderation console remain
  unavailable and are surfaced honestly in the UI.
