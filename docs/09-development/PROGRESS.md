# Progress Log

Newest entries at top. One entry per work session. Keep it factual: task IDs, changes,
commands run, test counts, blockers. Do not mark tasks done here without evidence.

## Status Board

| Milestone | Status | Notes |
|---|---|---|
| Documentation baseline (v0.1.0) | done | 35 docs in `docs/` + 6 root files + 2 placeholder READMEs |
| M1 Foundation | done (mock providers) | T-001…T-009, T-052, T-053 implemented in Rust; M1 frontend on real API; T-035 adapter awaiting sandbox creds |
| M2 Catalog & Requests | done (mock providers) | T-013/014, T-017/018, T-020/021, T-023 implemented in Rust; M2 frontend on real API; loans/payments pages still mock until M3 |
| M3 Money & Custody | backend done (mock providers); frontend still mock | Loans/payments/codes/refunds/jobs/renewal/phone-share API in Rust; web switch to real API pending |
| M4 Trust, Admin, Launch | frontend done; launch blocked | All 14 admin pages + state shells; backend, hardening, E2E, deploy remain todo |

## Task Status

| Status | Count |
|---|---|
| Backend done (M1) | T-001, T-002, T-003, T-004, T-005, T-006, T-007, T-008, T-009, T-052, T-053 |
| Backend done (M2) | T-013, T-014, T-017, T-018, T-020, T-021, T-023 |
| Backend done (M3) | T-025 (mock + Zibal adapter), T-026, T-028, T-029, T-030, T-031, T-033, T-034, T-037/038 API portions (renewal, phone share) |
| Backend partial | T-035 (Melipayamak adapter written; sandbox credentials not exercised), T-047 (headers + prod guards; CSP pending), T-048 (global/auth limits; per-upload/per-search pending) |
| Backend done (reference data) | T-058 API endpoints; frontend option loading remains |
| Frontend deliverables done against mock layer | T-010, T-011, T-012, T-015, T-016, T-019, T-022, T-027, T-032, T-036…T-046, T-059, T-061 |
| blocked_needs_decision | T-057 (deactivation/sessions endpoints, G-02), T-060 (moderation API, G-03) |
| Backend/API/ops tasks | T-024…T-026, T-028…T-031, T-033/034, T-040, T-054…T-056 remain todo |

## Session Log

### 2026-12-08 — M3 backend: loans, payments, custody codes, refunds, jobs
- Scope: `api/` only; docs updated. Frontend still reads loans/payments from the mock
  layer until the M3 web switch.
- Delivered endpoints (§5): `GET /me/loans` (role/status groups, pagination),
  `GET /loans/:id` (participant-only detail with actions, code snapshot, phone-share
  flags, rating eligibility), `POST /loans/:id/payment`, `GET /payments/callback`,
  handover/return `start|confirm`, `POST /loans/:id/cancel`, `renew` + `approve|reject`,
  `POST|DELETE /loans/:id/share-phone`, and test-only `POST /payments/mock/complete`.
  Response shapes mirror the frontend mock (`web/server/mock/lending.ts`) field-for-field.
- Money: payment rows snapshot `amount_irr`/shares from settings
  (`participation_amount_irr=200000`, `fund_share_percent=75`); callback is idempotent by
  `track_id` and writes both append-only ledger rows + loan event in one transaction;
  cancel refunds only pre-handover (`payment.status=paid`, `handover_confirmed_at IS NULL`)
  reversing both ledgers exactly.
- Codes: HMAC-SHA256 with `code_pepper`; TTL 600 s; 5 attempts; 120 s cooldown; hourly cap.
  Fixed a transaction bug where a wrong/expired attempt rolled back the attempt counter:
  failed attempts now commit (`commit_on_error`) while the transition still returns the
  error, so attempt exhaustion (CODE_003) is reached correctly.
- Jobs (`api/src/jobs/mod.rs::run_once`): purge OTP → reconcile payments (>15 min verify,
  >2 h fail as `session_expired`) → expire unpaid loans at deadline (skipping loans with a
  pending payment session, releasing the book) → expire stale pending requests (48 h) →
  reminders (due-2/due-day/overdue-3/overdue-7) → refund retry. Idempotent via
  `loan_events.event_key` + `ON CONFLICT DO NOTHING`.
- Tests: new `api/tests/lending_flow.rs` (3 integration tests against real PostgreSQL):
  full lifecycle (payment → callback replay → ledgers 150000/50000 → handover code
  attempts/expiry/lockout → active with due_date → reminder idempotency → return →
  completed + can_rate), cancel-after-payment reverses ledgers once (second cancel
  REQ_005), and expiry jobs for unpaid loans + stale requests.
- Gates: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
  (7 unit + 8 auth_flow + 3 lending_flow = 18) all pass.
- Next: M3 frontend switch (payment UI/result page, loan list/detail, cancel/refund) to
  the real API, then M4 ratings/disputes/admin. Real Zibal/Melipayamak remain mock until
  sandbox creds are present in `.env`. No commits made.

### 2026-12-08 — M1/M2 frontend switch to the real API (web against Rust API)
- Scope: `web/` only; no backend behavior changes. Every M1/M2 screen now reads/mutates
  the real Rust API through the server adapter `web/lib/server/data.ts` (cookies
  forwarded server-side); loans/payments/disputes/admin stay on the mock layer until
  M3/M4.
- Delivered: public pages (`/`, `/books`, `/books/:id`, `/users/:id`, `/how-it-works`,
  `/fund-rules`); app pages (dashboard, my-books, profile, onboarding, notifications,
  requests list/detail, chats list/thread, book create/edit/manage); mutations switched —
  book pause/resume via `PATCH /books/:id` with `status`, request accept uses backend
  `loan_id`, notifications read/read-all paths, book images/avatar as multipart `file`.
- Contract fixes found by the switch: `CreateBook.category_id` is required (UI forced a
  category and dropped the "no category" option); `toBookDetail` synthesizes cover/owner
  card from `images` + `owner.stats`; chat `mine` computed client-side from `viewerId`;
  WS URL includes `/api/v1`. Home page marked `force-dynamic` so `npm run build` needs
  no live API.
- Live verification (docker db + MinIO, API :8080, Next :3000, mock OTP `123456`):
  OTP login → onboarding for two users → book create (category required) → request →
  accept (awaiting_payment loan) → chat message; all checked pages return 200 for owner,
  borrower and anonymous (public pages, dashboards, my-books, profile, notifications,
  requests list/detail, chats list/thread, book detail/manage/edit, public profile) and
  show live data (book title, chat message, counterparty, avatar). Multipart uploads
  verified against the real API: book image (201, served from `/uploads/public/...`,
  rendered as cover on my-books/public detail) and avatar (200, rendered on owner page).
- Gates: web `npm run lint`, `npm run typecheck`, `npm run test` (42 tests), `npm run
  build` all pass. Rust unchanged this session; previous gate (`fmt`, `clippy
  -D warnings`, 8 integration tests) remains green.
- Known gaps: dashboard loan section still reads mock `listLoans` until M3; API global
  rate limit surfaces as a page-level error under bursty manual testing (expected);
  no commits made.

### 2026-12-08 — M2 backend: catalog, requests, chat, notifications (Rust + PostgreSQL)
- Scope: Rust `api/` only; no schema changes (M2 tables already existed from T-002) and
  no product behavior beyond `FEATURES.md`/`API_SPECIFICATION.md`.
- Delivered: T-013 book CRUD, pause/remove, image upload/delete with cover rules and
  settings-based image/listing limits; T-014 normalized search (`pg_trgm` indexes),
  filters, pagination; T-017 request create/cancel with conversation + owner
  notification, duplicate/limit/own-book guards; T-018 accept/reject transactionally
  (loan `awaiting_payment`, pending payment snapshot, other pending requests expired);
  T-020 notifications list/unread-count/mark-read/read-all; T-021 conversations,
  messages REST fallback, report, and `WS /ws/conversations/:id` broadcast with
  origin+cookie auth; T-023 public profile (`GET /users/:id`) with stats and recent
  visible ratings (no phone).
- Guard rails: lending entry points require completed onboarding (`PROFILE_001`, 403);
  availability now distinguishes `awaiting_payment` from `on_loan`; book update/remove
  persist changed columns (fixed an ActiveModel no-op where edits were dropped).
- Tests: `cargo test` → 8 integration tests (5 existing + 3 new) against real
  `bss_test` PostgreSQL: book create/search/image/foreign-edit/last-image/pause/remove;
  request duplicate + second-borrower expiry + accept atomicity (amount 200,000 IRR) +
  participant-only chat + notifications read-all + accepted-unpaid cancel; incomplete
  profile blocked from book/request creation. Gate: `cargo fmt --check`,
  `cargo clippy --all-targets -- -D warnings`, `cargo test`.
- Docs: `API_SPECIFICATION.md` §12 backend status, `ERROR_HANDLING.md` PROFILE_001 gate
  note, this log.
- Known gaps: chat `unread_count` is always 0 (no per-message read receipts in schema);
  payment deadline expiry, handover/return, ledgers and jobs are M3; frontend still
  serves M2 features from the mock layer until the switch.
### 2026-12-08 — M1 backend: auth, profile, admin, storage (Rust + PostgreSQL)
- Scope: new `api/` crate (Rust 1.100, Axum 0.7, SeaORM 1.1) and raw-SQL migrations;
  PostgreSQL 16 + MinIO via `docker-compose.yml` (host ports 5434/9002/9003). No product
  behavior beyond M1; no commits made.
- Delivered: T-001 scaffold + migrate/bootstrap binaries; T-002 migrations and idempotent
  seeds (cities, categories, settings); T-003 config validation + production guards;
  T-004 error envelope, `X-Request-Id`, access/rate limiting, security headers;
  T-005/T-006 phone OTP (HMAC-SHA256, 120 s TTL, 5 attempts, resend cooldown), access
  JWT + rotating refresh cookies, refresh-reuse revocation, CSRF, logout; T-007 profile
  read/update, onboarding gate, avatar upload; T-008 admin OTP auth, separate admin
  sessions, role claim checked against DB, admin audit base; T-009 storage trait with
  mock and S3/MinIO (SigV4 PUT/DELETE/presign, bucket auto-create) implementations;
  T-052 seeds + `bootstrap_admin` CLI; T-053 `/healthz` + `/readyz` (DB + storage).
- Reference endpoints: T-058 `GET /cities`, `GET /categories` implemented; API spec
  updated (§2.1, verify/refresh/avatar shapes, §12 backend status).
- Tests: `cargo test` → 5 integration tests against real `bss_test` PostgreSQL:
  OTP login → profile onboarding → avatar upload/serving; refresh rotation + reuse
  revocation (AUTH_007); CSRF and auth enforcement; expired OTP; admin login role gate.
  Gate: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`.
- Manual verification: migrations + seeds applied; `/healthz` and `/readyz` 200 with
  MinIO; OTP login with mock SMS (masked phone only); `pending_profile` → `active` after
  PATCH; avatar 70-byte PNG uploaded through the S3 adapter and fetched byte-identical
  from the public bucket; admin bootstrap prints masked phone only.
- Blockers: Zibal and Melipayamak sandbox credentials not present in `.env` (mock
  providers active; adapters are not claimed as verified integrations). Frontend still
  served by its mock layer; M1 switch is the next frontend step.

### 2026-12-08 — Full frontend implementation (mock-backed)
- Scope: `web/` only. All 44 documented pages implemented (9 public, 2 auth, 16 app,
  14 admin, 3 system). No Rust `api/` crate exists; every server call is served by the
  in-process mock layer so the product is fully explorable offline.
- Architecture: Next.js 16 App Router (RSC + client actions), typed `apiFetch`/
  `adminApiFetch` client, catch-all mock API `web/app/api/v1/[...path]/route.ts`,
  deterministic seed store in `web/server/mock/`, HttpOnly cookie sessions with refresh,
  CSRF header/origin checks, server-side capability checks for admin routes.
- Money/custody honesty: fee is snapshotted 200,000 IRR; fund/platform split computed
  server-side; ledgers append-only; refund only pre-handover; payment result never trusts
  redirect parameters; codes/OTP never returned or logged in plaintext.
- Admin: capability-filtered navigation plus server gates; users/books/loans/disputes/
  settings/ledgers/audit/SMS logs; phone masking; no code reveal; compensation capped.
- API contract alignment: handover/return `start|confirm`, `share-phone` POST/DELETE,
  `export.csv`, `payout-record`, single `POST /admin/ledgers/adjustment` now match
  `API_SPECIFICATION.md`. Remaining sandbox simplifications are listed in
  `API_SPECIFICATION.md` §12.
- Tests: 42 passing in 5 files (`domain-lending` 12, `auth` 9, `admin` 9, `format` 9,
  `auth-form` 3); jsdom setup with router/fetch mocks.
- Verified: `npm run typecheck` clean; `npm run lint` clean (0 errors, 0 warnings);
  `npm run test` 42/42; `npm run build` succeeded (all 44 routes emitted).
- Screenshots (production build, headless Chromium): `docs/07-design/screenshots/`
  (landing, catalog, book detail, login, loan detail, admin dashboard, mobile).
- Blockers: backend absent (payment/SMS/WS are mock-only); G-01 reference endpoints,
  G-02 deactivation/sessions, G-03 moderation console have honest disabled/unavailable UI.
- Not committed: working tree left for review (`web/` is untracked).

### 2026-12-08 — Page discovery & detailed page specifications (docs only)
- Scope: analysis/documentation only; no frontend pages, APIs, schema, or business-rule changes.
- Created `docs/03-product/PAGE_INVENTORY.md`, `PAGE_SPECIFICATIONS.md`, `USER_JOURNEYS.md`,
  `INFORMATION_ARCHITECTURE.md`, `NAVIGATION_STRUCTURE.md`, `ROLE_PAGE_ACCESS_MATRIX.md`,
  `MVP_PAGE_PRIORITIES.md`, `PAGE_DEPENDENCIES.md`, `EDGE_CASES_AND_STATES.md`;
  updated `USER_FLOWS.md` (page mapping only) and `09-development/TASKS.md`
  (page→task map + gap-fill T-058…T-061; existing IDs preserved).
- Result: 44 confirmed pages (39 P0, 5 P1, 0 P2) + 1 proposed moderation console; full
  10-section specs; 16 journeys; access matrix; build waves.
- Findings: 12 cross-doc conflicts (C-01…C-12) recorded in `PAGE_INVENTORY.md` §7 and the
  authoritative design docs corrected; 9 contract/API gaps (G-01…G-09), notably missing
  cities/categories endpoints, deactivation/sessions endpoints, and moderation discovery.
- No code, API, schema, or task-status changes; `web/` untouched.
- Status: awaiting user approval before implementing any product page.

### 2026-12-08 — Design system & frontend foundation
- Tasks: T-010 (in_progress, partial: tokens/typography/RTL/formatters/primitives; layouts and app shell pending)
- Docs: created `docs/07-design/DESIGN_BRIEF.md`, `BRAND_IDENTITY.md`, `COLOR_PALETTE.md`,
  `TYPOGRAPHY.md`, `SPACING_AND_LAYOUT.md`, `RESPONSIVE_DESIGN.md`, `ACCESSIBILITY.md`;
  rewrote `DESIGN_SYSTEM.md`, `COMPONENTS.md`, `UI_GUIDELINES.md`, `PAGES.md`.
  Added AGENTS.md §2.B Design System First Rule; README layout/status; ADR-031.
- Web: scaffolded `web/` (Next 16 + TS + Tailwind v4 CSS-first). Tokens in
  `app/globals.css`; Vazirmatn self-hosted; `lib/format.ts` (Persian digits, Toman,
  Jalali via Intl); `lib/cn.ts`, `lib/copy.ts`; 21 UI primitives; `Money`/`JalaliDate`;
  noindex placeholders `/` and `/design` (living reference); Vitest format tests.
- Verified: `npm run typecheck` clean; `npm run lint` clean; `npm run test` 9/9 passed;
  `npm run build` succeeded (`/`, `/_not-found`, `/design` static); production HTML has
  `<html lang="fa" dir="rtl">`; font served 200; contrast checked (success/warning tuned
  for AA — see COLOR_PALETTE §4).
- Blockers: none. Open: logo asset, domain, dark mode deferred (see ADR-031 / OPEN_QUESTIONS).
- Next: T-010 layouts/app shell, T-011 public pages, T-001 backend scaffold.

### 2026-12-07 — Documentation baseline
- Created `docs/` structure and all product/architecture/testing/deployment documents.
- Created root `README.md`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.env.example`, `.gitignore`.
- Created `tests/README.md` and `scripts/README.md` placeholders.
- Decisions recorded in `DECISIONS.md` (ADR-001…030); open items in `OPEN_QUESTIONS.md`.
- Next: scaffold repository (T-001) and migrations (T-002).

---

## Template (copy for each session)

```
### YYYY-MM-DD — <short title>
- Tasks: T-0xx (status change)
- Changed: <files/modules>
- Verified: <commands + results, e.g., cargo test: 42 passed>
- Blockers: <none | OQ-xx | decision needed>
- Next: <task IDs>
```
