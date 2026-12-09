# BSS — End-to-End (E2E) Browser Test Plan

**Date:** 2026-12-09  
**Scope:** Full-stack verification of the BSS web application (`web/`, Next.js 16.5.1 App Router) and backend API (`api/`, Rust/Axum + PostgreSQL + S3/MinIO) through **built-in internal browser subagents only**.

## 1. Test Strategy

### 1.1 Mandatory Internal-Browser Policy
All user-facing UI, navigation, form submission, authentication cookie/CSRF behavior, mock payment redirection, verification code dialogs, and responsive checks are executed directly against the running UI on `http://localhost:3000` using the environment's built-in `browser` subagent.

- **Prohibited substitutes:** Playwright, Selenium, Puppeteer, Cypress, external browsers, or direct HTTP API calls / SQL edits were **not** substituted for user-facing browser workflows.
- **Supplementary diagnostics:** PostgreSQL ledger invariant queries (`fund_ledger`, `platform_ledger`) and `/test/last-code` retrieval (available only when `APP_ENV=local|test` with `TEST_SECRET`) were used strictly as test-oracle / audit diagnostics alongside live browser actions, plus automated Rust and Vitest regression gates.

### 1.2 Viewport & UI/UX Audit Matrix
Every major role workflow was audited at three viewports in RTL Persian layout (`dir="rtl"`):
- **Desktop:** `1280px` width (full top header bar, multi-column grids, expanded admin sidebar)
- **Tablet:** `768px` width (breakpoint behavior for header navigation, collapsible admin drawer, tables)
- **Mobile:** `375px` width (bottom navigation bar clearance, sticky action footers, card wrapping, zero horizontal overflow where `scrollWidth <= clientWidth`)

Visual and accessibility checks covered Persian text rendering, Jalali date formatting, Persian digit localization vs `font-mono` reference IDs, native `<select>` controls, centered modals, toast placement below sticky bars, loading/empty/error states, and zero console/CORS errors.

---

## 2. Environment & Mock Boundaries

| Component | Configuration in `.env.dev` | Notes |
|---|---|---|
| Frontend | `http://localhost:3000` (Next.js App Router) | Proxies `/api/v1/*` and serves App Router pages |
| Backend API | `http://localhost:8080` (Axum, `bss-api`) | Rust crate with PostgreSQL & MinIO |
| Database | PostgreSQL (`:5434`, DBs `bss` & `bss_test`) | Docker `bss-db-1`; migrations applied |
| Object Storage | MinIO (`:9002`, bucket `bss`) | Docker `bss-minio-1`; cover & avatar uploads |
| Payment Provider | `PAYMENT_PROVIDER=mock` | Interactive mock gateway route `/payment/mock` |
| SMS Provider | `SMS_PROVIDER=mock` | Offline SMS capture; test retrieval via `/test/last-code` |
| Dev Rate Limits | `OTP_HOURLY_LIMIT=30`, `RATE_GLOBAL_PER_MINUTE=600`, `RATE_AUTH_PER_MINUTE=60` | Tuned in `.env.dev` for concurrent multi-agent QA (`OTP_RESEND_COOLDOWN_SECONDS=60` kept) |
| Real-time Chat | `NEXT_PUBLIC_CHAT_WS_URL` unset | Exercised over REST + polling fallback |

### Documented Scope & Mock Boundaries
1. **Payments & SMS:** Live Zibal gateway redirects/IP checks and live Melipayamak SMS delivery require sandbox credentials (`OPEN_QUESTIONS.md`); QA exercised offline `mock` adapters.
2. **Admin Business Modules & Member Disputes:** While member/loan/payment/rating/user-management/admin-management routes run on real PostgreSQL APIs, `/disputes*` and admin operational modules (`/admin` KPIs, `/admin/books`, `/admin/loans`, `/admin/disputes`, `/admin/settings`, `/admin/ledgers/*`, `/admin/audit-log`, `/admin/sms-logs`) still read/write `web/server/mock/admin.ts` pending `T-040`/`T-045`.
3. **Time-Based Background Jobs:** 24h payment expiry, 48h request expiry, D-2/D0/D+3/D+7 reminders, and clock-advanced OTP/token expiry are verified with deterministic clock tests in `api/tests/` rather than multi-day wall-clock waits in the browser.

---

## 3. Isolated Test Roles & Accounts

Three primary accounts plus a fourth Support Staff role account were prepared using supported CLI/app onboarding mechanisms in the local dev environment (`APP_ENV=local`). Credentials and unmasked phones are intentionally redacted:

| Role | Masked Identifier | Account Provisioning & Purpose |
|---|---|---|
| **Lender (Owner)** | `0930***0001` | Normal member user; onboarded in browser (`Lender` profile), lists books, responds to requests, initiates handover, approves renewals, confirms return completion UI, rates borrower |
| **Borrower** | `0930***0002` | Separate normal member user; onboarded in browser, searches catalog, submits requests, executes mock payment & pre-handover cancel/refund, chats, shares phone, requests renewal, enters return code, rates lender |
| **Administrator (Full)** | `0930***0003` | Seeded/managed admin account via `bss-admin`; tests `/admin/login`, user suspension/unsuspension, admin CRUD (`create`/`edit`/`disable`), member promotion, financial/dispute/audit inspection |
| **Support Staff (RBAC)** | `0930***0004` | Limited staff account created during Admin QA to verify `/forbidden?from=admin` authorization enforcement on restricted admin/ledger/settings pages |

---

## 4. Parallel Execution & Coordination Rules

- **Session isolation:** Each role (`Lender`, `Borrower`, `Admin/Support`) ran inside an independent internal `browser` subagent context with isolated cookies/sessions.
- **File safety:** Browser subagents were test-only; code edits were centralized after bug consolidation, followed by targeted re-verification subagent runs (`fd9ac75b`, `07040339`, `f0e9f199`).
- **Staged uploads:** Cover/avatar test PNGs were staged inside each subagent's sandbox upload path (`browser_sandbox/uploads/`) without writing temporary binaries into the repository.
- **Explicit shared lifecycle coordination:**
  - **Cycle 1 (Round 2):** Lender created Book #1 (30d) & Book #2 -> Borrower requested both -> Lender rejected Book #2 & accepted Book #1 -> **Loan #1** progressed through mock payment -> wrong/valid handover code -> chat + phone share -> renewal request + approval -> wrong/valid return code -> mutual 5-star ratings -> Admin inspected resulting public/admin stats.
  - **Cycle 2 (Round 2 + Step C.2):** Borrower requested a paid loan (**Loan #2**), completed mock payment, tested invalid/valid pre-handover cancel -> verified `refund_status: completed`, zero-sum PostgreSQL ledger reversal, and refunded UI.
  - **Cycle 3 (Step C post-fix retest):** Lender uploaded cover image & created Book #3 (`15` days) -> Borrower requested & tested interactive `/payment/mock` fail -> retry -> paid on **Loan #3** -> Lender confirmed handover with cooldown/resend/dialog verification -> `active` state verified.

---

## 5. Scenario Coverage Matrix (Mapped to `TEST_CASES.md` / `ACCEPTANCE_CRITERIA.md`)

| Suite ID | Role | Scenarios Covered | Mapped Docs (`TC-*` / `AC-*`) |
|---|---|---|---|
| `E2E-PUB-01..06` | Unauth / Public | Landing SSR, informational/legal pages, book catalog search, Persian ي/ك normalization, category/city/condition filters, sort & filter reset, book detail SSR, public profile PII safety | `TC-09`, `TC-15..17`, `AC-04`, `AC-07`, `AC-08` |
| `E2E-AUTH-01..08` | All Roles | Protected route `?next=` redirect, phone/OTP validation, wrong OTP attempts, OTP verify without double-submit `429`, onboarding profile gate, logout `204` clean redirect, 404 semantics, multi-role isolation | `TC-01..08`, `AC-01..04` |
| `E2E-LND-01..14` | Lender (`A`) | Profile & avatar upload/rejection, book create/edit/validation, `15|30` loan periods, cover upload, `/my-books`, `/requests/[id]` accept/reject, handover cooldown/wrong/valid confirm, `due_date`, renewal UI gating & approval, chat, phone share, completion, borrower rating, notifications | `TC-08..14`, `TC-18`, `TC-23..24`, `TC-29..34`, `TC-40`, `TC-47`, `TC-55`, `AC-05..10`, `AC-13..17`, `AC-21`, `AC-24`, `AC-31` |
| `E2E-BRW-01..15` | Borrower (`B`) | Dashboard & onboarding, catalog filter reset, request creation & status/rejection view, `/payment/mock` fail/retry/confirm & `/payment/result`, pre-handover cancel reason & refund UI + ledger sum check, `awaiting_handover` phone share, `active` stepper/dates, `/chats/[id]` messaging, renewal request, return wrong/valid code, lender rating & profile stats, notifications, logout | `TC-18..22`, `TC-25..27`, `TC-31..35`, `TC-40`, `TC-47..49`, `TC-55`, `TC-58..59`, `AC-09..17`, `AC-20..21`, `AC-24..25`, `AC-31` |
| `E2E-ADM-01..14` | Admin / Staff (`C`) | Admin login `403` member block & `?next=`, Support Staff RBAC `/forbidden`, dashboard, `/admin/users*` suspend/unsuspend, `/admin/admins*` create/`409`/edit/disable/enable, member promotion, real profile loan/rating inspection, mock `/admin/books`, `/admin/loans`, `/admin/disputes` claim/decide/payout, `/admin/settings`, `/admin/ledgers/*` empty validation, `/admin/audit-log` Persian labels, `/admin/sms-logs`, logout | `TC-51..56`, `TC-60`, `AC-27..30`, `AC-32` |
| `E2E-RWD-01..06` | All Roles | Desktop `1280px`, Tablet `768px`, Mobile `375px` viewports, modal centering/overflow, single native `<select>` chevron, toast header clearance, zero console/CORS errors | Design guidelines (`PAGES.md`, `COMPONENTS.md`, `RESPONSIVE_DESIGN.md`) |
