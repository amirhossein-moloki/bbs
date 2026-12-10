# Progress Log

Newest entries at top. One entry per work session. Keep it factual: task IDs, changes,
commands run, test counts, blockers. Do not mark tasks done here without evidence.

## Status Board

| Milestone | Status | Notes |
|---|---|---|
| Documentation baseline (v0.1.0) | done | 35 docs in `docs/` + 6 root files + 2 placeholder READMEs |
| M1 Foundation | done (mock providers) | T-001…T-009, T-052, T-053 implemented in Rust; M1 frontend on real API; T-035 adapter awaiting sandbox creds |
| M2 Catalog & Requests | done (mock providers) | T-013/014, T-017/018, T-020/021, T-023 implemented in Rust; M2 frontend on real API; loans/payments pages still mock until M3 |
| M3 Money & Custody | backend done (mock providers); frontend on real API | Loans/payments/codes/refunds/jobs/renewal/phone-share API in Rust; loan/payment screens read the real API through `web/lib/server/data.ts` (mock payment/SMS providers) |
| M4 Trust, Admin, Launch | in progress | Ratings backend + UI switch done (T-039); admin auth, `/admin/users*`, `/admin/admins*`, and `bss-admin` CLI on real API; remaining admin pages/disputes still on mock |

## Task Status

| Status | Count |
|---|---|
| Backend done (M1) | T-001, T-002, T-003, T-004, T-005, T-006, T-007, T-008, T-009, T-052, T-053 |
| Backend done (M2) | T-013, T-014, T-017, T-018, T-020, T-021, T-023 |
| Backend done (M3) | T-025 (mock + Zibal adapter), T-026, T-028, T-029, T-030, T-031, T-033, T-034, T-037/038 API portions (renewal, phone share) |
| Backend done (M4) | T-039 (ratings API + web entry point; `dispute` action still filtered until T-040) |
| Backend partial | T-035 (Melipayamak adapter written; sandbox credentials not exercised), T-047 (headers + prod guards; CSP pending), T-048 (global/auth limits; per-upload/per-search pending) |
| Backend done (reference data) | T-058 API endpoints; frontend option loading remains |
| Frontend deliverables done against mock layer | T-010, T-011, T-012, T-015, T-016, T-019, T-022, T-027, T-032, T-036…T-046, T-059, T-061 |
| blocked_needs_decision | T-057 (deactivation/sessions endpoints, G-02), T-060 (moderation API, G-03) |
| Backend/API/ops tasks | T-024…T-026, T-028…T-031, T-033/034, T-040, T-054…T-056 remain todo |

## Session Log

### 2026-12-10 — Catalog review queue & duplicate merging: design (ADR-036)
- User request: design a review queue for duplicate books and merging, after deciding
  against a closed seeded catalog (ADR-033 stands).
- Product decisions confirmed with the owner: merge scope = reference entities
  (`authors`/`translators`/`publishers`/`works`), never physical book listings; review
  by `admin` + `support` (`ManageCatalog`, audited); detection = similarity job +
  member reports; owner-typed display strings on books are never rewritten.
- Deliverable: `docs/04-architecture/CATALOG_REVIEW.md` (soft merge with one-hop
  `merged_into_id` redirect, `catalog_duplicate_candidates` queue with pending-pair
  uniqueness, pg_trgm detection at 0.55, merge cascade incl. `works_title_author_unique`
  collisions and ISBN reconciliation, admin/member API surface, RBAC/audit/security
  mapping, tests, rollout). ADR-036 added as Proposed; `API_SPECIFICATION.md` §2.2/§8
  marked planned; OQ-21/OQ-22 logged; tasks T-062…T-066 added.
- No code or migrations shipped in this session; next step T-062 (migration 000011 +
  redirect plumbing). Gate not run (docs-only change).

### 2026-12-10 — Foreign authors in the catalog and a friendlier author picker
- User request: grow the author list with foreign authors whose names are Persian,
  and make picking an author on the book form easier.
- Data: appended 10,930 foreign literary authors (novelists, poets, playwrights,
  essayists, children's and short-story writers) sourced from Wikidata: non-Iranian
  citizenship, a Persian Wikipedia article for notability, Persian label as the name.
  Generic occupation `writer` was excluded (≈18k mostly non-literary biographies).
  Queries and the exclusion rationale are in `api/data/references/SOURCE.md`;
  `authors.txt` is now 13,494 names (2,564 Iranian + foreign block).
- Seeded the dev DB with `ENV_FILE=../.env.dev cargo run --bin seed_references`:
  authors 13,493 parsed, 10,928 inserted, 2,565 already present.
- `SuggestInput`: suggestions also load on focus when the field has a value; lists
  scroll (`max-h-64`); a "نتیجه‌ای پیدا نشد" row explains free text is allowed;
  Enter picks the highlighted (else first) match instead of submitting the form;
  spinner while fetching; `aria-haspopup="listbox"`.
- `/references/{authors,translators,publishers}` suggestions now sort prefix matches
  first (two queries: `starts_with` then `contains`, merged in the repository) and
  works suggestions order title-prefix matches first.
- Verified: `cargo clippy -- -D warnings`, `npm run typecheck`, `npm run lint`,
  `npm run test` (9 files / 62 tests) and a manual browser check on `/books/new`
  (focus, typing «شامل»/«داستای», Enter selection, no-results state).

### 2026-12-09 — Frontend `BSS_API_MODE=mock|api` switch
- Added standalone frontend env switching via `BSS_API_MODE` (`api` default or `mock` offline mode) in `web/.env.example`, `web/.env.local`, and `.env.example`, backed by `apiMode()`/`isMockMode()` in `web/lib/server/api.ts`, conditional `rewrites()` in `web/next.config.ts`, and `mock` vs `api` branches in `web/lib/server/{auth,data}.ts` and `web/app/session/refresh/route.ts`.
- Aligned `web/app/api/v1/[...path]/route.ts`, `web/server/mock/{db,auth,catalog,lending,admin}.ts`, and `web/lib/payment.ts` with current UI contracts (admin management CRUD/guards, active-admin checks, multipart avatar/book image upload parsing, `/me/books`, `/notifications/*`, `/payments/mock/complete` redirect, `awaiting_handover` `share_phone`, `conversation_id`, `payment.status = "refunded"`).
- Verified with `npm run lint` (`0` warnings/errors), `npm run typecheck`, `npm run test` (`8` Vitest files / `58` passed including `web/tests/data-source-mode.test.ts`), both `BSS_API_MODE=mock npm run build` and `BSS_API_MODE=api npm run build`, and offline `BSS_API_MODE=mock next dev -p 3001` smoke checks (`/api/v1/health`, `/api/v1/cities`, `/`, `/books`, admin OTP + `/admin/admins`) with `:8080` closed and zero `ECONNREFUSED` logs.

### 2026-12-09 — Autonomous real-user browser E2E QA, bug fixes (22/23), and regression gates
- **Browser QA Scope:** Executed 63 end-to-end user workflows via built-in internal `browser` subagents (`04b96979`, `ef9afa25`, `2a0da7ba`, `c67e3e21`, `fd9ac75b`, `07040339`, `f0e9f199`) across 3 coordinated lifecycles (`Loan #1` happy path + wrong/valid custody codes + chat + phone share + renewal + mutual 5-star ratings + Loan #2 pre-handover cancel/refund with PostgreSQL 0-sum ledger verification + Loan #3 interactive `/payment/mock` fail/retry/confirm + handover), RBAC checks (`Lender`, `Borrower`, `Full Admin`, `Support Staff`), and Desktop (`1280px`), Tablet (`768px`), and Mobile (`375px`) viewports (with offline `mock` payment/SMS adapters and unset `NEXT_PUBLIC_CHAT_WS_URL`).
- **Bugs Found & Fixed:** Discovered 23 issues (`P0: 0`, `P1: 8`, `P2: 9`, `P3: 6`); fixed and re-verified 22 in browser (`BUG-01`..`BUG-22`), with 1 minor P3 UX issue left open (`BUG-23`, empty category `<Select>` placeholder cue on `/books/new`). Key fixes spanned `api/src/{handlers,services}/loans.rs` (`conversation_id`, `awaiting_handover` `share_phone`, `"refunded"` `refund_status`), `docs/06-api/{openapi.yaml,API_SPECIFICATION.md}`, `.env.dev` dev limits, `web/proxy.ts`, `web/lib/server/{api,auth,data}.ts`, `web/lib/{payment,status,types,validation,api/client}.ts`, and UI/domain/admin components/pages.
- **Verification Gates & Deliverables:** Created `docs/10-testing/{E2E_TEST_PLAN.md,E2E_TEST_RESULTS.md,BUG_REPORT.md,REGRESSION_TEST_REPORT.md}`. Passed `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` (0 warnings), `cargo test` (`37 passed`), `npm run lint` (0 errors/warnings), `npm run typecheck`, `npm run test` (`7 files / 54 passed`, including 6 new tests in `web/tests/regressions.test.tsx`), `npm run build` (Next.js `16.5.1`, 15 static routes), and `redocly lint docs/06-api/openapi.yaml` (valid, 5 pre-existing warnings).

### 2026-12-09 — Admin CLI (`bss-admin`) + admin/user management API & UI
- Added `bss-admin` CLI (`api/src/bin/bss_admin.rs`, wrapper `scripts/bss-admin`) with global
  flags (`--env-file`, `--json`, `--help`, `--version`), subcommands (`create`/`add` with
  TTY prompts and `--upsert`, `promote`, `list`/`ls`, `update`/`set-role`,
  `disable`/`deactivate`, `enable`/`activate`), automatic `.env.dev` loading via shared
  `utils::env::load_env`, masked phone output, audit logging, session revocation, and
  last-admin protection. Updated `bootstrap_admin.rs` to use `load_env` and delegate to
  `services::admin_users`.
- Implemented backend endpoints in `api/src/handlers/admin_users.rs` and
  `api/src/services/admin_users.rs`: `GET|POST /api/v1/admin/admins`,
  `PATCH /api/v1/admin/admins/:id`, `GET /api/v1/admin/users`,
  `GET /api/v1/admin/users/:id`, `POST /api/v1/admin/users/:id/suspend`, and
  `POST /api/v1/admin/users/:id/unsuspend` with audited 403 denials (`admin_denied`),
  strict JSON rejection, masked phones in audit logs, self-lockout and last-active-admin
  guards, and `bss_aa` cookie `Path=/` fix (`api/src/utils/cookies.rs`) so Next.js SSR
  `/admin/*` pages receive the admin session cookie.
- Switched Next.js admin auth (`/api/v1/admin/auth/*`, `/api/v1/admin/me`), `/admin/users`,
  and `/admin/users/[id]` to the real Rust API (`web/next.config.ts`,
  `web/lib/server/auth.ts`, `web/lib/server/data.ts`), added fallback `api/v1/admin/me`
  verification in `web/app/api/v1/[...path]/route.ts` for remaining mock admin screens,
  and added `/admin/admins` (`AdminCreateDialog`, `AdminAccountActions`) plus
  `AdminPromoteUserAction` on `/admin/users/[id]` (admin-only).
- Synchronized `docs/06-api/openapi.yaml`, `docs/06-api/API_SPECIFICATION.md`,
  `docs/04-architecture/AUTHORIZATION.md`, `docs/07-design/PAGES.md`, and `README.md`.
- Verification: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`,
  `cargo test` (11 lib unit + 4 `bss_admin` unit + 8 `admin_management` + 9 `auth_flow` +
  4 `lending_flow` + 1 `reference_seed` = 37 passing), CLI smoke suite against `bss_test`,
  `redocly lint` (0 errors, 5 pre-existing expected warnings), and `npm run lint &&
  npm run typecheck && npm run test && npm run build` (6 test files, 48 passing).

### 2026-12-09 — OpenAPI spec + Swagger UI served by the API
- Added the canonical OpenAPI 3.0.3 contract at `docs/06-api/openapi.yaml` (57 paths,
  62 operations, 51 schemas) covering every implemented endpoint; admin business APIs
  and member disputes are explicitly out of scope. Redocly lint is clean except five
  expected warnings (redirect callback, WS 101, probes).
- Embedded the spec into the Rust binary (`include_str!`) and served it at
  `GET /api/v1/openapi.yaml` and `/api/v1/openapi.yml` (`application/yaml`).
- Vendored Swagger UI 5.36.0 offline under `api/static/swagger-ui/` and served it at
  `GET /api/v1/docs`; the page adds `X-Requested-With` on mutations and the spec URL is
  absolute so the no-trailing-slash redirect cannot break assets.
- Added Next rewrites for `/api/v1/docs(/:path*)` and `/api/v1/openapi.y(a)ml`, so
  `http://localhost:3000/api/v1/docs` works same-origin with cookie auth.
- Verified in the in-app browser: all tags/paths/schemas render; "Try it out" on
  `GET /api/v1/cities` returned 200 in ~100 ms with real seeded data. Backend
  `cargo fmt --check`/`clippy -D warnings` and frontend lint/typecheck clean.

### 2026-12-09 — Frontend↔API integration audit and fixes
- Audited the live path browser → Next rewrite → Rust API with both servers running
  against the dev Postgres. Confirmed OTP login, refresh, `/me`, books/detail,
  requests, loans, conversations, notifications, settings, and references are served by
  the Rust API through `next.config.ts` rewrites (the catch-all route handler is only
  reached for unlisted paths).
- Fixed three integration defects:
  - added `/api/v1/references/:path*` to the rewrites so author/translator/publisher
    autocomplete uses the seeded catalog instead of mock suggestions;
  - corrected renewal approval/rejection call from `/renewal/{approve|reject}` to the
    documented `/renew/{approve|reject}`;
  - mock gateway now follows the returned callback URL, so payment no longer stays
    `awaiting_payment` after confirmation.
- Verified a full lifecycle through the Next proxy and browser: OTP login (SKIP_OTP
  local-only), mock payment (fund 150,000 / platform 50,000 IRR ledger split), handover
  code, return code, completion, and rating (201).
- Gate: `npm run lint`, `npm run typecheck`, `npm run test` (43 passing), `npm run build`.
- Remaining not connected by design: admin panel and disputes run on the in-memory mock
  (`/api/v1/admin/*`, `/api/v1/disputes/*` are not rewritten; pages import
  `@/server/mock/*`); backend admin business APIs and disputes (T-040, T-045) are todo.
- Chat uses REST polling unless `NEXT_PUBLIC_CHAT_WS_URL` is set; rewrites do not proxy
  WebSocket upgrades, so that variable must point at the API origin.

### 2026-12-09 — Real Persian reference lists for authors, translators, publishers
- User request: seed Persian author/publisher/translator lists using only real data.
- Data: 2,564 authors and 824 translators from Wikidata (Iranian citizenship, Persian
  labels, writer/poet/translator occupations); 105 publishers from the Persian Wikipedia
  categories «شرکت‌های انتشاراتی کتاب ایران» and «شرکت‌های انتشاراتی ایران». No
  hand-written names; queries, sources, licenses, and counts are in
  `api/data/references/SOURCE.md`.
- `services/reference_seed.rs` parses, normalizes (`utils::text`), deduplicates, and
  inserts with `ON CONFLICT (name_norm) DO NOTHING`; existing member-contributed
  spellings are never overwritten. `bin/seed_references.rs` embeds the three lists.
- Applied to the dev DB: first run inserted 2564/824/105; second run inserted 0/0/0.
  Totals: authors 2566 (2 pre-existing from books), translators 824, publishers 105.
- Tests: 3 unit (parse/dedupe, invalid input, embedded-list counts) + 1 integration
  (double seed is idempotent); full `cargo test` passes (10 unit + 14 integration).
- No API/UI change: the existing `/references/authors|translators|publishers`
  suggestion endpoints serve the new rows.

### 2026-12-09 — Optional SKIP_OTP login bypass for non-production
- User request: allow login with code `000000` when an env flag is enabled.
- `config.rs`: `skip_otp` from `SKIP_OTP` (default false); startup **refused** when
  `APP_ENV=production`; `otp::verify` accepts `000000` only for a live, unexpired
  challenge and still consumes it (normal session issuance, user + admin login).
- Startup logs a warning while the flag is active; no code/phone is logged.
- Tests: new `skip_otp_accepts_fixed_code_for_live_challenge`; existing test proves
  `000000` still fails when the flag is off. `cargo fmt --check`, clippy `-D warnings`,
  `cargo test` (13 integration tests across auth/lending) pass.
- Docs: `.env.example`, `AUTHENTICATION.md` (bypass rules).

### 2026-12-09 — Editorial frontend redesign + real-browser QA (ADR-035)
- User request: install relevant design skills and redesign the entire implemented BSS
  frontend into a distinctive, production-quality product surface without changing
  routes, API contracts, business rules, auth, or form behavior.
- Skills: design guidance installed/consulted (`ui-ux-pro-max` pack in
  `.qoder/skills/ui-ux-pro-max/`, better-web-ui hierarchy/typeset/arrange/colorize/polish/
  a11y/forms/empty-state), applied within the existing token system — no new UI library,
  font, or styling framework.
- Design layer (ADR-035): forest ink surface family (`surface-ink`, `on-ink*`) for
  full-bleed bands, the auth aside, and the admin rail; `.type-display`, `.type-kicker`,
  `.type-quote`, `.eyebrow`; shell 1200; hairline section headers; cards without default
  shadow; 48 px inputs; Button `inverse`/`onDark`; split-screen auth; admin forest rail
  with wrapping mobile nav; sticky contents rail on info pages; receipt-style `FeeNotice`;
  shared `StatePage` for 404/403/suspended/error/payment-result states; editorial logo
  tile. Tokens/utilities only — no component hex or arbitrary spacing introduced.
- Surfaces redesigned: landing, books list/detail, how-it-works, legal/info pages,
  public profile, auth/onboarding, dashboard, my-books, book new/edit/owner detail,
  requests list/detail, loans list/detail, chats list/thread, notifications, profile,
  disputes list/detail, payment mock/result, all admin pages incl. login, ledgers, audit
  and SMS logs, plus loading/error/not-found/forbidden/suspended states.
- Bugs found by browser QA and fixed: OTP verify submitted the stale 5-digit code
  (`onComplete` now passes the completed value; regression test added); onboarding sent
  `city_id=0` (now seeds the first real city); closed chat threads rendered a dead
  composer; `/how-it-works` CTA ignored the session; disputes used a bespoke empty box;
  admin mobile nav hid items behind horizontal scroll; renewal hint and dev-SMS copy
  were inaccurate; destructive loan actions were visually loud on the list page.
- QA: headless Chromium over CDP at 390×844 and 1440×900 against the seeded API
  (owner/borrower, completed loan, pending payment, conversations, notifications);
  admin pages re-checked with the support role. Not re-verified: completed mock-payment
  success view, admin `[id]` detail pages after the redesign, `/books` list re-shot.
- Gates: `npm run lint` clean, `npm run typecheck` clean, `npm run test` 43 passing
  (5 files), `npm run build` succeeds. Backend untouched.

### 2026-12-09 — Brand palette v2: emerald on neutral (ADR-034)
- User request: replace the v1 warm palette (paper `#F6F1E7`, olive `#4F6146`, amber
  accent) with the approved emerald-on-neutral system; light implemented, dark tokens
  documented only (ADR-022 light-only MVP preserved).
- `web/app/globals.css`: all primitive values replaced; `--amber*` primitives removed,
  `--olive*` renamed `--emerald*`; semantic `accent` family now maps to emerald (single
  brand hue); status colors unchanged; shadows/overlays rebased to `rgb(23 28 25 / …)`.
  Contrast-driven support values: `--ink-subtle #616E65`, `--border-strong #829287`,
  `--emerald-hover #12563F`, `--disabled-text #8A968D` (table + deviation log in
  COLOR_PALETTE.md §4).
- `web/app/layout.tsx` themeColor → `#F7F8F7`. No component hex values existed
  (verified by grep); token classes pick the new values up automatically.
- Docs: COLOR_PALETTE.md rewritten (light + dark token tables, new WCAG 2.2 contrast
  table, deviation log, dark caveat `#28634F` on `#101512` = 2.63:1); BRAND_IDENTITY,
  DESIGN_SYSTEM, DESIGN_BRIEF, UI_GUIDELINES, ACCESSIBILITY, COMPONENTS, PAGES,
  SPACING_AND_LAYOUT updated; ADR-034 added to DECISIONS.md. AGENTS.md has no color
  values — unchanged.
- Verification: dev server + in-app browser computed-style checks on `/`, `/design`,
  `/books`, `/login`, `/how-it-works` — zero old-palette computed colors; primary
  button `#176B55`/white, secondary neutral, danger/disabled/badge/star tokens correct.
  Gates: `npm run lint`, `npm run typecheck`, `npm run test` (42), `npm run build` all
  green. Backend untouched.
- Retained: mock-only placeholder book-cover/evidence SVGs keep mixed illustration
  colors (demo content, not tokens).

### 2026-12-09 — In-system catalog + optional ISBN (ADR-033)
- User request: selectable نویسنده/مترجم/ناشر and an optional book-title list that does
  not block unknown books, plus a global book code (ISBN). Answers: organic in-system
  catalog, ISBN optional, reference tables with FK.
- Migration `m20261208_000010_book_references`: new tables `authors`/`translators`/
  `publishers` (unique `name_norm`) and `works` (unique `(title_norm, author_id)`,
  unique `isbn`, trgm index); `books.author_id` NOT NULL + `translator_id`/
  `publisher_id`/`isbn`; backfill from existing books. Rebuilt `bss_test` and applied
  migrations 1–10.
- API: `POST/PATCH /books` accept optional `isbn` (digit normalization incl.
  Persian/Arabic, hyphen strip, ISBN-10→13 conversion, checksum; VALIDATION_001
  `details.field="isbn"`); PATCH clear-on-null (double_option). Reference rows upserted
  and `works` inserted/refreshed in the book transaction. New authenticated endpoints
  `GET /references/authors|translators|publishers|works?q=` (max 8). `q` search now
  matches ISBN too. Integration tests added to `tests/auth_flow.rs` (auth, normalization,
  ISBN-10 conversion, invalid-checksum 400, suggest endpoints, PATCH clear).
- Web: SuggestInput pattern documented in `docs/07-design/COMPONENTS.md` before
  implementation; new `web/components/ui/suggest-input.tsx` (combobox, debounced,
  keyboard-accessible, free text always accepted); book form uses works suggestions for
  title (prefills author/translator/publisher/ISBN) and name suggestions for
  author/translator/publisher; optional ISBN field with client+server validation; ISBN
  shown on the public book detail page. Mock layer: `/references/*` routes, suggest
  helpers, ISBN in mock book create/update/detail/seed.
- Gates: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
  (19 tests) all green; `npm run lint`, `npm run typecheck`, `npm run test` (42),
  `npm run build` all green.
- Docs updated: DATABASE_SCHEMA §2 (catalog tables/columns/indexes),
  API_SPECIFICATION §2.2 + §3 (isbn, /references), FEATURES F-03, COMPONENTS,
  DECISIONS ADR-033.

### 2026-12-08 — Catalog: translator/publisher fields (ADR-032)
- User request: add مترجم (translator) and ناشر (publisher) to every book.
- Migration `m20261208_000009_book_bibliography`: `books.translator`/`publisher`
  VARCHAR(120) nullable + `translator_norm`/`publisher_norm TEXT NOT NULL DEFAULT ''
  with gin_trgm_ops indexes (same normalize-on-write pattern as title/author).
- API: optional on POST/PATCH `/books` (≤120 chars, BOOK_001); returned in book detail;
  `q` search now matches translator/publisher too. PATCH uses a `double_option` serde
  helper so JSON `null` clears the value while omission keeps it — this also fixed the
  pre-existing (broken) clear-on-null for `description` and `estimated_value_irr`.
- Tests: extended `book_crud_images_and_search_flow` — create with translator/publisher
  echoed, search by translator, PATCH `{"translator": null}` clears while publisher
  survives (Persian query percent-encoded in the test URI).
- Web: `BookDetail` type + server adapter mapping, mock layer (DbBook, BookInput,
  create/update, detail), form inputs مترجم/ناشر (optional, ≤120), public detail page
  shows «ترجمهٔ … · ناشر: …» under the author.
- Docs: DATABASE_SCHEMA (books DDL + indexes), API_SPECIFICATION §3 (fields, PATCH
  null semantics, q coverage), FEATURES F-03, ADR-032.
- Gate: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
  (19 passed: 7 unit + 8 auth_flow + 4 lending_flow); web `npm run lint`, `typecheck`,
  `test` (42 passed), `build` — all green.

### 2026-12-08 — M4 backend: ratings API + web entry point enabled
- Tasks: T-039 (backend + frontend switch). Scope: `api/` ratings endpoint, one-line
  web adapter change, docs. No schema changes (ratings table existed since T-002).
- API: new `services/ratings.rs`; `POST /loans/:id/ratings` — participant-only (404 for
  strangers), `completed` only (RATE_001), once per `(loan, rater)` (RATE_002; DB
  `UNIQUE(loan_id, rater_id)` backstop), within settings `rating_window_days` of
  `returned_at` (RATE_003), `stars` must be 1–5 (VALIDATION_001 otherwise), optional
  comment trimmed and ≤500 chars (RATE_004). Returns 201
  `{id, loan_id, ratee_id, stars, comment, created_at}`; inserts the rating and a
  `rating_received` notification for the ratee in one transaction (`FOR UPDATE` loan
  lock). Public profile stats/last-5 already consumed ratings (T-023).
- Web: removed `rate` from the `M4_ACTIONS` filter in `web/lib/server/data.ts` and set
  `can_rate` from the API response; the existing rating dialog in
  `LoanActionsPanel` is now reachable end-to-end (`dispute` stays filtered until T-040).
- Tests: new `ratings_rules_once_per_side_window_and_profile` (RATE_001 before
  completion, VALIDATION_001 stars=0, RATE_004 501-char comment, 404 stranger, 201 both
  sides, RATE_002 duplicate, `can_rate`/`my_rating_submitted` flip, public profile
  avg 4.0/count 1/comment visible, exactly one `rating_received` notification,
  RATE_003 after the 30-day window). Gate: `cargo fmt --check`,
  `cargo clippy --all-targets -- -D warnings`, `cargo test` (7 unit + 8 auth_flow +
  4 lending_flow = 19) all pass. Web gate: `npm run lint`, `npm run typecheck`,
  `npm run test` (42), `npm run build` all pass.
- Environment note: this machine has no Docker/WSL/PostgreSQL service, so tests ran
  against a scratch `embedded-postgres` cluster (PostgreSQL 19) on `127.0.0.1:5432`
  (data in `.tmp-pg/pgdata`; safe to delete). It needed `--encoding=UTF8 --locale=C`
  (default WIN1252 init breaks Persian seed text) and `127.0.0.1` instead of
  `localhost` in `DATABASE_URL`/`TEST_DATABASE_URL` (server listens IPv4-only; `::1`
  is refused, which made sqlx time out). `.env` was created from `.env.example` with
  those URLs; switch back to the compose port 5434 if Docker becomes available.
- Docs: `API_SPECIFICATION.md` §12 ratings status. No commits made.
- Next: T-040 disputes API + UI (7-day window, ≤5 private evidence images, admin
  decision, compensation cap 10,000,000 IRR), then admin business APIs, hardening/E2E.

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
