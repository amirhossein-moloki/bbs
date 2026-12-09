# BSS — Bug Report

**Reporting Date:** 2026-12-09  
**Source:** Autonomous Real-User Browser E2E Testing (Rounds 1, 2 & Step C)

## Summary Breakdown

| Metric | Count |
|---|---|
| **Total Bugs Discovered** | **23** |
| **Bugs Fixed & Browser Re-Verified** | **22** |
| **Bugs Open (Deferred)** | **1** (`BUG-23`) |

| Severity | Total | Fixed | Open | Definition |
|---|---|---|---|---|
| **P0 — Critical** | **0** | 0 | 0 | Security breach, unauthorized data/admin bypass, or permanent financial corruption |
| **P1 — High** | **8** | 8 | 0 | Core lending, auth redirect, payment/refund, modal blocking, or admin tablet/mobile workflows broken |
| **P2 — Medium** | **9** | 9 | 0 | Unreliable controls, duplicate OTP submit race, missing deadlines/phone actions, aborted logout |
| **P3 — Low** | **6** | 5 | 1 | Visual/UI polish, copy clarity, redundant links, empty select placeholder (`BUG-23`) |

---

## Bug Records

### P1 — High Severity Bugs (8 Total: 8 Fixed)

#### `BUG-01` — Book creation form offered invalid loan duration `14` days and omitted `15` days
- **Sub-Agent / Role:** Sub-Agent A (`ef9afa25`) · Lender (`0930***0001`)
- **Affected Page / Workflow:** `/books/new` (`web/components/domain/book-form.tsx`)
- **Steps to Reproduce:** Open `/books/new`, select `14 روز`, fill required fields, and submit.
- **Expected Behavior:** Only API-supported lending periods (`15` and `30` days) should be offered and accepted (`201`).
- **Actual Behavior:** UI offered `[7, 14, 21, 30, 45, 60]`; choosing `14` returned `400 BOOK_001` from backend validation.
- **Severity:** `P1`
- **Root Cause:** Hardcoded UI duration list diverged from domain/API validation (`15 | 30`).
- **Fix Applied:** Restricted selectable durations to `[15, 30]` in `web/components/domain/book-form.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** `fd9ac75b` verified `[15, 30]` options and successfully created 15-day Book #3 (`01a25a99-e290-700a-bc4e-b6071fe3671a`, `browser_evidence/fd9ac75b-1b8a-48ff-a02d-ca0a375f0ac2/final_step_51.png`).

#### `BUG-02` — Payment initiation used client Next router navigation toward `:8080`, bypassing interactive mock gateway and hitting CORS/`405`
- **Sub-Agent / Role:** Sub-Agent B (`2a0da7ba`) · Borrower (`0930***0002`)
- **Affected Page / Workflow:** `/loans/[id]` -> `/payment/mock` -> `/payment/result`
- **Steps to Reproduce:** Open an `awaiting_payment` loan and click the payment action button.
- **Expected Behavior:** Browser navigates cleanly to `/payment/mock` (in mock mode) where payment can succeed or be cancelled, then lands on `/payment/result`.
- **Actual Behavior:** `router.push(redirect_url)` triggered an internal Next.js RSC request directly to backend `:8080`, failing with CORS/`405` and bypassing interactive `/payment/mock`.
- **Severity:** `P1`
- **Root Cause:** Relative/external payment gateway redirect URL was passed into client-side `router.push()` instead of resolving navigation mode cleanly.
- **Fix Applied:** Added `paymentNavigationTarget` in `web/lib/payment.ts` and updated `web/components/domain/loan-actions-panel.tsx` and `web/components/domain/payment-retry-button.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** `07040339` verified full `/payment/mock` cancel -> `/payment/result` failed -> retry -> `/payment/mock` confirm -> `/payment/result` paid on Loan #3 with zero `:8080` CORS/`405` errors (`07040339/browser_sandbox/screenshots/step_129_shot_1.png`, `step_134_shot_1.png`, `step_134_shot_2.png`, `step_138_shot_1.png`, `browser_evidence/07040339-4913-4d99-8571-bc0c0ad49767/final_step_143.png`).

#### `BUG-03` — Unauthenticated redirects dropped original destination (`?next=`)
- **Sub-Agent / Role:** Sub-Agent B (`2a0da7ba`) & Sub-Agent C (`c67e3e21`) · Member & Admin
- **Affected Page / Workflow:** Unauthenticated access to `/requests`, `/admin/users`, etc.
- **Steps to Reproduce:** Log out, visit `/requests` or `/admin/users`, then complete authentication.
- **Expected Behavior:** Redirect to `/auth?next=%2Frequests` or `/admin/login?next=%2Fadmin%2Fusers`, and return to intended page after login.
- **Actual Behavior:** `?next=` was stripped; users always landed on `/dashboard` or `/admin`.
- **Severity:** `P1`
- **Root Cause:** Server layout guards lacked current pathname header propagation and safe relative `next` forwarding.
- **Fix Applied:** Added `web/proxy.ts` (`x-pathname`), `safeNextPath` in `web/lib/validation.ts`, and updated `web/app/(app)/layout.tsx`, `web/lib/server/auth.ts`, `web/app/(auth)/auth/page.tsx`, and `web/app/(auth)/onboarding/page.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** `07040339` (`/requests` -> `?next=%2Frequests` -> post-login `/requests`) and `f0e9f199` (`/admin/users` -> `/admin/login?next=%2Fadmin%2Fusers`, `f0e9f199/browser_sandbox/screenshots/step_14_shot_1.png`).

#### `BUG-04` — SSR loopback calls hit API global rate limit (`429 -> 500`)
- **Sub-Agent / Role:** Initial Browser Probe (`04b96979`) · Public SSR
- **Affected Page / Workflow:** `/` and SSR pages under concurrent load
- **Steps to Reproduce:** Load SSR pages concurrently across multiple Next/browser workers sharing `127.0.0.1`.
- **Expected Behavior:** Server-rendered requests attribute client identity properly and do not fail with `500`.
- **Actual Behavior:** All Next.js SSR fetches hit `api:8080` from loopback IP bucket (`120/min`), triggering `429` then unhandled `500` on `/`.
- **Severity:** `P1`
- **Root Cause:** `apiServer` omitted forwarded client IP headers and `.env.dev` global limit matched loopback concurrency.
- **Fix Applied:** Forwarded client IP headers in `web/lib/server/api.ts` and updated `.env.dev` dev limits (`RATE_GLOBAL_PER_MINUTE=600`, `RATE_AUTH_PER_MINUTE=60`, `OTP_HOURLY_LIMIT=30`).
- **Retest Result & Evidence:** **Fixed & Passed.** `04b96979/final_step_2.png` and all Rounds 1/2/Step C tests completed cleanly with zero rate-limit `500` errors.

#### `BUG-05` — Modal dialogs visually shifted/clipped and lacked vertical scroll containment
- **Sub-Agent / Role:** Sub-Agents A, B & C · Shared UI Component
- **Affected Page / Workflow:** `<Dialog>` overlays (`CodeDialog`, cancel dialog, admin dispute/ledger dialogs)
- **Steps to Reproduce:** Open any centered modal dialog across member or admin views, especially on compact viewports.
- **Expected Behavior:** Modal centers properly (`translate(-50%, -50%)`), stays opaque, and scrolls internally within `90dvh`.
- **Actual Behavior:** Entrance keyframe stacked a second `translate(-50%, -50%)`, misaligning and clipping modal buttons/forms.
- **Severity:** `P1`
- **Root Cause:** Conflicting transform in `@keyframes bss-dialog-in` (`web/app/globals.css`) and missing `max-h-[90dvh] overflow-y-auto` in `web/components/ui/dialog.tsx`.
- **Fix Applied:** Fixed keyframe animation in `web/app/globals.css` and added bounded overflow scrolling & surface stability in `web/components/ui/dialog.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** Verified centered dialogs across `fd9ac75b/final_step_150.png`, `07040339/browser_sandbox/screenshots/step_45_shot_1.png`, and `f0e9f199/browser_sandbox/screenshots/step_80_shot_1.png`, `step_92_shot_2.png`.

#### `BUG-06` — Admin panel unreadable at tablet (`768px`) / mobile (`375px`) and wide tables clipped left columns
- **Sub-Agent / Role:** Sub-Agent C (`c67e3e21`) · Admin (`0930***0003`)
- **Affected Page / Workflow:** `/admin/*` panel layout & `/admin/{admins,users,books,loans,disputes,audit-log,sms-logs}` tables
- **Steps to Reproduce:** Open `/admin/admins` or `/admin/books` at `768px` or `375px` viewport widths.
- **Expected Behavior:** Sidebar collapses into a toggleable menu drawer on `<1024px`; tables fit cleanly without clipping actions or wrapping badges mid-phrase.
- **Actual Behavior:** Permanent `264px` sidebar squeezed content tables off-screen; multi-line badges and wide raw UUIDs broke layout and clipped left action columns.
- **Severity:** `P1`
- **Root Cause:** Fixed admin sidebar without `lg:` breakpoint collapse, unwrapped UUID strings, and missing `whitespace-nowrap` on role badges.
- **Fix Applied:** Updated `web/app/admin/(panel)/layout.tsx`, `web/components/admin/admin-nav.tsx` (collapsible `منوی مدیریت`), `web/components/ui/badge.tsx` (`whitespace-nowrap`), and compact columns/UUID truncation across admin table pages (`users`, `admins`, `books`, `loans`, `disputes`, `audit-log`, `sms-logs`, `users/[id]`).
- **Retest Result & Evidence:** **Fixed & Passed.** `f0e9f199` verified Desktop (`/admin/admins`, `step_56_shot_1.png`), Tablet `768px` (`browser_evidence/f0e9f199-a4e9-4ef5-9c31-6a24b30f52e5/final_step_143.png`), and Mobile `375px` (`step_66_shot_1.png`) with `scrollWidth <= clientWidth` and single-line `بررسی‌کنندهٔ اختلاف` badge.

#### `BUG-21` — Pre-handover loan cancellation sent free-text string instead of enum (`400 VALIDATION_001`)
- **Sub-Agent / Role:** Sub-Agent B (`2a0da7ba`) · Borrower (`0930***0002`)
- **Affected Page / Workflow:** `/loans/[id]` pre-handover cancellation on Loan #2 (`01a25a7f-bc13-729d-a96b-92b8548b7848`)
- **Steps to Reproduce:** On a paid `awaiting_handover` loan, open cancel dialog, enter a free-text Persian cancellation reason, and confirm.
- **Expected Behavior:** Structured reason selection (`mutual`, `no_show`, `other`) plus optional note submits cleanly (`200 cancelled`).
- **Actual Behavior:** UI rendered an arbitrary text input and sent non-enum text in `reason`, causing API rejection (`400 VALIDATION_001`).
- **Severity:** `P1`
- **Root Cause:** Mismatch between API enum contract (`no_show | mutual | other` + optional `note`) and frontend text input.
- **Fix Applied:** Updated `web/components/domain/loan-actions-panel.tsx` to use `<Select>` for enum reason (`mutual|no_show|other`) plus optional `note`.
- **Retest Result & Evidence:** **Fixed & Passed.** `07040339` cancelled Loan #2 cleanly via the reason dropdown (`07040339/browser_sandbox/screenshots/step_45_shot_1.png`, `browser_evidence/07040339-4913-4d99-8571-bc0c0ad49767/final_step_111.png`).

#### `BUG-22` — Refunded cancelled loan displayed `refund_status: "none"` in API and `"ناموفق"` (Failed) in UI
- **Sub-Agent / Role:** Sub-Agent B (`2a0da7ba`) · Borrower & Lender · `/loans/[id]`
- **Affected Page / Workflow:** Post-refund view of Loan #2 (`01a25a7f-bc13-729d-a96b-92b8548b7848`)
- **Steps to Reproduce:** Inspect a paid loan after `POST /loans/:id/cancel` completes a full refund (`payments.status = 'refunded'`, `refunds.status = 'completed'`).
- **Expected Behavior:** `GET /loans/:id` returns `refund_status: "refunded"` and payment status `"refunded"`; UI displays `بازپرداخت‌شده` and `وجه بازگردانده شد`.
- **Actual Behavior:** `loans.rs` checked only `payment.status == "paid"` when computing `refund_status`, returning `"none"`; frontend status map fell back `"refunded"` to `"ناموفق"` (`failed`) and `"بدون بازگشت"`.
- **Severity:** `P1`
- **Root Cause:** Backend status check omitted `"refunded"` state and frontend status/type maps omitted `"refunded"`/`"completed"` refund display labels.
- **Fix Applied:** Fixed `api/src/services/loans.rs` (`matches!(payment.status.as_str(), "paid" | "refunded")`), synced `docs/06-api/openapi.yaml` (`PaymentStatus` enum) and `API_SPECIFICATION.md`, added test coverage in `api/tests/lending_flow.rs`, and updated `web/lib/{types,status,server/data}.ts` and `web/app/(app)/loans/[id]/page.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** `07040339` verified `بازپرداخت‌شده`, `وجه بازگردانده شد`, and `"هزینهٔ مشارکت پرداخت‌شده به حساب شما بازگردانده شد."` (`07040339/browser_sandbox/screenshots/step_122_shot_1.png`).

---

### P2 — Medium Severity Bugs (9 Total: 9 Fixed)

#### `BUG-07` — Main public/app header wrapped nav links and clipped user avatar at Tablet `768px`
- **Sub-Agent / Role:** Sub-Agent B (`2a0da7ba`) · Public / Member (`768px`)
- **Affected Page / Workflow:** Global navbar (`web/components/layout/{site-header,nav-links,mobile-menu,account-menu}.tsx`)
- **Steps to Reproduce:** Open `/books` or authenticated pages at `768px` width.
- **Expected Behavior:** Navigation switches cleanly to mobile drawer below `lg` (`1024px`) so items never wrap or clip avatar.
- **Actual Behavior:** Horizontal menu appeared at `md` (`768px`), wrapping nav items and clipping user menu.
- **Severity:** `P2`
- **Root Cause:** Tailwind breakpoint `md:` was too narrow for Persian nav link labels + search/account actions.
- **Fix Applied:** Updated collapse breakpoint from `md:` to `lg:` across header/menu components.
- **Retest Result & Evidence:** **Fixed & Passed.** Verified at `768x900` & `375x812` in `07040339` (`step_65_shot_1.png`, `step_73_shot_1.png`).

#### `BUG-08` — Phone share showed inverted toast, static button label, and missing action in `awaiting_handover`
- **Sub-Agent / Role:** Sub-Agents A (`ef9afa25`) & B (`2a0da7ba`) · Lender & Borrower
- **Affected Page / Workflow:** `/loans/[id]` & `api/src/services/loans.rs`
- **Steps to Reproduce:** Share/revoke phone on accepted/awaiting_handover loan and check button text & toast.
- **Expected Behavior:** Action available in `awaiting_handover` and `active`; response `{ shared }` shows accurate toast and updates toggle label.
- **Actual Behavior:** Backend excluded `"share_phone"` from `awaiting_handover` actions; UI read wrong response key (`my_phone_shared`) causing inverted toast and stale button text.
- **Severity:** `P2`
- **Root Cause:** API `awaiting_handover` action list omitted `"share_phone"` and UI read mismatched JSON property.
- **Fix Applied:** Added `"share_phone"` to `awaiting_handover` actions in `api/src/services/loans.rs` and fixed response handling/label in `web/components/domain/loan-actions-panel.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** Verified pre-handover phone share + `{ shared }` toast + toggle label on Loan #3 (`07040339/browser_sandbox/screenshots/step_43_shot_2.png`).

#### `BUG-09` — Active loan detail omitted `due_date` (`مهلت بازگشت`)
- **Sub-Agent / Role:** Sub-Agents A (`ef9afa25`) & B (`2a0da7ba`) · Lender & Borrower
- **Affected Page / Workflow:** `/loans/[id]` (`web/app/(app)/loans/[id]/page.tsx`)
- **Steps to Reproduce:** View an `active` loan detail page.
- **Expected Behavior:** Due date (`مهلت بازگشت`) is clearly shown in Jalali format in header, extension card, and summary.
- **Actual Behavior:** `due_date` was missing from active loan metadata rendering.
- **Severity:** `P2`
- **Root Cause:** Loan detail template rendered timestamps without `due_date` helper rows.
- **Fix Applied:** Added Jalali `مهلت بازگشت` rendering across header, renewal card, and summary in `web/app/(app)/loans/[id]/page.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** `fd9ac75b` verified `مهلت بازگشت` across 3 page regions on active Loan #3 (`browser_evidence/fd9ac75b-1b8a-48ff-a02d-ca0a375f0ac2/final_step_172.png`).

#### `BUG-10` — Owner viewed borrower-facing renewal action copy on active loans
- **Sub-Agent / Role:** Sub-Agent A (`ef9afa25`) · Lender
- **Affected Page / Workflow:** `/loans/[id]` (`web/app/(app)/loans/[id]/page.tsx`)
- **Steps to Reproduce:** Open an active loan as the book owner and inspect the renewal section.
- **Expected Behavior:** Renewal request copy/controls only show for `role === "borrower"`.
- **Actual Behavior:** Owner saw borrower renewal CTA explanatory sentence.
- **Severity:** `P2`
- **Root Cause:** Missing `role === "borrower"` guard around renewal copy block.
- **Fix Applied:** Gated borrower renewal copy on `role === "borrower"` in `web/app/(app)/loans/[id]/page.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** Confirmed absent on owner active Loan #3 (`browser_evidence/fd9ac75b-1b8a-48ff-a02d-ca0a375f0ac2/final_step_172.png`).

#### `BUG-11` — Custody `CodeDialog` lacked resend cooldown button and showed misleading sample digit placeholder
- **Sub-Agent / Role:** Sub-Agent A (`ef9afa25`) · Lender & Borrower
- **Affected Page / Workflow:** `/loans/[id]` handover/return `CodeDialog` (`web/components/domain/loan-actions-panel.tsx`)
- **Steps to Reproduce:** Start handover/return code verification and open `CodeDialog`.
- **Expected Behavior:** Dialog offers a resend code button with live 120s cooldown timer and clean empty instructions without fake sample digits.
- **Actual Behavior:** No resend action existed inside dialog, and helper text contained confusing fixed 6-digit sample text.
- **Severity:** `P2`
- **Root Cause:** Omitted resend timer state and hardcoded static placeholder in dialog helper copy.
- **Fix Applied:** Added live cooldown state & resend trigger button and removed fake digit example in `web/components/domain/loan-actions-panel.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** `fd9ac75b` verified disabled `ارسال مجدد کد تحویل (۱۱۹ ثانیه)` and centered dialog (`browser_evidence/fd9ac75b-1b8a-48ff-a02d-ca0a375f0ac2/final_step_150.png`).

#### `BUG-12` — `CodeInput` double-submitted `verify()` calls (triggering `429`) and hid `retry_after_seconds`
- **Sub-Agent / Role:** Sub-Agent A (`ef9afa25`) · Auth & Admin Login (`CodeInput`)
- **Affected Page / Workflow:** `/auth`, `/admin/login` (`web/components/ui/code-input.tsx`, `web/components/auth/auth-form.tsx`, `web/components/admin/admin-auth-form.tsx`, `web/lib/api/client.ts`)
- **Steps to Reproduce:** Type or paste a 6-digit OTP rapidly or trigger resend rate limit.
- **Expected Behavior:** Only one `verify` request fires when 6 digits complete; `429` errors show Persian retry wait duration.
- **Actual Behavior:** Auto-submit + submit button raced duplicate calls (`429`) and discarded `retry_after_seconds`.
- **Severity:** `P2`
- **Root Cause:** Missing in-flight `verifyingRef` lock, sequential focus timing edge cases in `CodeInput`, and `messageOf` ignoring `retry_after_seconds`.
- **Fix Applied:** Guarded single submission with `verifyingRef`, fixed digit focus behavior in `web/components/ui/code-input.tsx`, and added `messageWithRetryOf` in `web/lib/api/client.ts`.
- **Retest Result & Evidence:** **Fixed & Passed.** Verified single `200` OTP request on Lender (`fd9ac75b`) & Borrower (`07040339`), plus `429` retry countdown recovery on Admin (`f0e9f199/final_step_171.png`).

#### `BUG-13` — Clearing `/books` filters failed to reset search term `q`
- **Sub-Agent / Role:** Sub-Agent B (`2a0da7ba`) · Public Catalog (`/books`)
- **Affected Page / Workflow:** `/books` (`web/components/domain/book-filters.tsx`)
- **Steps to Reproduce:** Search a query `q` plus filter, then click `حذف فیلترها`.
- **Expected Behavior:** URL filters AND text search box `q` reset cleanly.
- **Actual Behavior:** URL reset, but uncontrolled input retained stale typed `q`.
- **Severity:** `P2`
- **Root Cause:** `<form>` inside `BookFilters` did not re-mount when `initial` props reset to empty query params.
- **Fix Applied:** Keyed `<form key={JSON.stringify(initial)}>` in `web/components/domain/book-filters.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** Verified `حذف فیلترها` clears `q` in `07040339/browser_sandbox/screenshots/step_22_shot_1.png`.

#### `BUG-14` — `StatePage` rendered nested `<main>` inside layout `<main>` on 404/error routes
- **Sub-Agent / Role:** Sub-Agent B (`2a0da7ba`) · Accessibility / Semantic Landmarks
- **Affected Page / Workflow:** `404` / `/forbidden` / `/suspended` (`web/components/layout/state-page.tsx`)
- **Steps to Reproduce:** Visit an unknown book ID under `(public)` or `(app)` layout and inspect DOM `<main>` count.
- **Expected Behavior:** Document contains a single `<main>` landmark.
- **Actual Behavior:** Nested `<main>` inside `<main>` violated landmark hierarchy.
- **Severity:** `P2`
- **Root Cause:** `StatePage` unconditionally rendered `<main>` even when embedded inside layout `<main>`.
- **Fix Applied:** Defaulted `asMain = false` on `StatePage` (`web/components/layout/state-page.tsx`) and enabled `asMain` explicitly only on standalone `/forbidden` and `/suspended` pages.
- **Retest Result & Evidence:** **Fixed & Passed.** `07040339` verified `<main>` count = `1` on unknown book 404.

#### `BUG-15` — Logout aborted in-flight `POST /logout` request (`net::ERR_ABORTED`)
- **Sub-Agent / Role:** Sub-Agents A, B & C · Auth / Admin Session
- **Affected Page / Workflow:** Logout from member account menu, mobile drawer, and admin navigation
- **Steps to Reproduce:** Click logout and monitor network calls during redirect.
- **Expected Behavior:** `POST /api/v1/auth/logout` or `/admin/auth/logout` finishes cleanly (`204 No Content`) before browser navigates.
- **Actual Behavior:** Immediate navigation aborted the un-awaited/retried `POST` (`net::ERR_ABORTED`) or threw on empty `204` body parsing.
- **Severity:** `P2`
- **Root Cause:** Retry behavior on logout mutations and immediate navigation before draining/completing `204` response.
- **Fix Applied:** Set `retry: false` and explicit `res.text()` drain for `204` in `web/lib/api/client.ts` and awaited logout before `window.location.assign()` in `account-menu.tsx`, `mobile-menu.tsx`, and `admin-nav.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** Clean `204` logout verified across `fd9ac75b`, `07040339`, and `f0e9f199` with zero `ERR_ABORTED`.

---

### P3 — Low Severity Bugs (6 Total: 5 Fixed, 1 Open)

#### `BUG-16` — Double dropdown chevron rendered inside native `<select>` controls
- **Sub-Agent / Role:** Sub-Agents A, B & C · Shared UI `<Select>`
- **Affected Page / Workflow:** `/books`, `/books/new`, `/admin/audit-log`, and all `<select>` forms
- **Steps to Reproduce:** View any `<Select>` field in Chromium (`Chrome/152`).
- **Expected Behavior:** Single native dropdown arrow per `COMPONENTS.md`.
- **Actual Behavior:** Custom absolute `<ChevronDown>` icon overlapped Chromium's native arrow (`▼`).
- **Severity:** `P3`
- **Root Cause:** `<Select>` rendered an extra icon inside the relative container alongside native styling.
- **Fix Applied:** Aligned `web/components/ui/select.tsx` to clean native `<select>` styling per `COMPONENTS.md`.
- **Retest Result & Evidence:** **Fixed & Passed.** Verified single arrow (`svg=0`) on `/books` (`07040339`), `/books/new` (`fd9ac75b`), and `/admin/audit-log` (`f0e9f199/browser_sandbox/screenshots/step_153_shot_1.png`).

#### `BUG-17` — Tracking UUID localized to Persian digits while `LoanStepper` step numbers used Latin digits
- **Sub-Agent / Role:** Sub-Agent B (`2a0da7ba`) · `/loans/[id]`
- **Affected Page / Workflow:** Loan detail tracking ID & progress stepper
- **Steps to Reproduce:** View payment tracking reference and step badges on `/loans/[id]`.
- **Expected Behavior:** Technical tracking UUID stays Latin `font-mono` for copyability while UI stepper indices use Persian digits.
- **Actual Behavior:** Formatting was inverted (Persianized UUID, Latin stepper digits).
- **Severity:** `P3`
- **Root Cause:** Applied digit conversion on tracking ref and omitted `toPersianDigits` in `LoanStepper`.
- **Fix Applied:** Rendered raw `font-mono` tracking ref in `web/app/(app)/loans/[id]/page.tsx` and applied `toPersianDigits` in `web/components/domain/loan-stepper.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** `07040339/browser_sandbox/screenshots/step_49_shot_1.png`.

#### `BUG-18` — Pre-handover loan displayed contradictory `"بدون بازگشت وجه"` text and hid fee split breakdown
- **Sub-Agent / Role:** Sub-Agent B (`2a0da7ba`) · `/loans/[id]`
- **Affected Page / Workflow:** Financial section on `/loans/[id]`
- **Steps to Reproduce:** View payment breakdown on `awaiting_handover` vs `active` loans.
- **Expected Behavior:** Display Fund share + Platform share split, show refundable badge before handover, and `غیرقابل بازگشت پس از تحویل` only after handover.
- **Actual Behavior:** Pre-handover state showed misleading `"بدون بازگشت وجه"` text without split breakdown.
- **Severity:** `P3`
- **Root Cause:** Payment card lacked Fund/Platform split rows and pre/post-handover conditional badge copy.
- **Fix Applied:** Added split breakdown rows and accurate pre/post-handover refund badges in `web/app/(app)/loans/[id]/page.tsx` and `web/lib/status.ts`.
- **Retest Result & Evidence:** **Fixed & Passed.** Pre-handover (`07040339/browser_sandbox/screenshots/step_51_shot_1.png`) and post-handover `غیرقابل بازگشت پس از تحویل` (`browser_evidence/fd9ac75b-1b8a-48ff-a02d-ca0a375f0ac2/final_step_172.png`).

#### `BUG-19` — Layout overlap: toast hid header, `/books/new` mobile bar sat behind bottom nav, `/my-books` tabs had vertical scrollbar
- **Sub-Agent / Role:** Sub-Agent A (`ef9afa25`) · Shared UI / Mobile
- **Affected Page / Workflow:** Global toast (`toast.tsx`), `/books/new` (`book-form.tsx`), `/my-books` (`my-books/page.tsx`)
- **Steps to Reproduce:** Trigger a toast notification; scroll `/books/new` at `375px`; inspect `/my-books` tab row.
- **Expected Behavior:** Toast clears `73px` navbar, sticky submit bar sits cleanly above mobile bottom nav, and `/my-books` tabs never scroll vertically.
- **Actual Behavior:** Elements collided with sticky navbars/bottom nav or showed an unwanted vertical scrollbar.
- **Severity:** `P3`
- **Root Cause:** Insufficient top/bottom offsets and unconstrained `overflow-y` on horizontal tab container.
- **Fix Applied:** Adjusted toast top offset (`web/components/ui/toast.tsx`), mobile bottom offset (`web/components/domain/book-form.tsx`), and `overflow-y-hidden` (`web/app/(app)/my-books/page.tsx`).
- **Retest Result & Evidence:** **Fixed & Passed.** Toast `y=96px > 73px` (`browser_evidence/fd9ac75b-1b8a-48ff-a02d-ca0a375f0ac2/final_step_127.png`), mobile sticky bar above bottom nav (`final_step_79.png`), `/my-books` tabs (`fd9ac75b/browser_sandbox/screenshots/step_79_shot_1.png`).

#### `BUG-20` — UX, Link & Validation Copy Polish Bundle
- **Sub-Agent / Role:** Sub-Agents A, B & C · Multiple Views
- **Affected Pages / Workflows:**
  1. `/loans/[id]` chat link routed to `/chats` index instead of `/chats/[id]` (`conversation_id` added to `LoanDetail`).
  2. `/requests/[id]` rendered a redundant `جزئیات` self-link to the current page.
  3. Forms used native HTML5 browser validation tooltips instead of custom Persian inline validation (`noValidate`).
  4. `/books/new` rendered duplicate `توضیحات` subheading.
  5. Authenticated public footer still displayed `ورود / ثبت‌نام`.
  6. `/admin/users/[id]` suspended banner leaked internal error code `AUTH_006`.
  7. `/admin/disputes` mock claim didn't immediately render assignee (`مسئول: مدیر آزمون`).
  8. `/admin/ledgers/*` submitted empty adjustment and closed dialog silently instead of showing inline validation.
  9. `/admin/audit-log` rendered raw English entity/action strings.
- **Expected Behavior:** Direct `/chats/[id]` linking, zero self-links/duplicate headings, unified Persian inline validation, clean role-appropriate footer/banners, immediate mock dispute assignee, validated ledger adjustments, and Persian audit labels.
- **Actual Behavior:** All 9 minor copy/UX mismatches observed during Round 1/2.
- **Severity:** `P3`
- **Root Cause:** Missing `conversation_id` on `LoanDetail` + piecemeal copy/form attribute omissions.
- **Fix Applied:** Updated `api/src/{handlers,services}/loans.rs`, `docs/06-api/{openapi.yaml,API_SPECIFICATION.md}`, `web/app/(app)/{loans/[id],requests/[id]}/page.tsx`, `web/components/domain/{request-actions,book-form}.tsx`, `web/components/layout/site-footer.tsx`, `web/app/(public)/layout.tsx`, `web/app/admin/(panel)/users/[id]/page.tsx`, `web/server/mock/{db,admin}.ts`, `web/components/admin/ledger-view.tsx`, and `web/app/admin/(panel)/audit-log/page.tsx`.
- **Retest Result & Evidence:** **Fixed & Passed.** Verified in Step C retests across `fd9ac75b`, `07040339`, and `f0e9f199` (`step_80_shot_1.png`..`step_80_shot_3.png`, `step_92_shot_2.png`, `step_97_shot_1.png`).

#### `BUG-23` — `/books/new` category `<Select>` visually displays first category while initial React state is empty (`""`) **[OPEN]**
- **Sub-Agent / Role:** Sub-Agent A (`fd9ac75b`) · Lender (`0930***0001`)
- **Affected Page / Workflow:** `/books/new` (`web/components/domain/book-form.tsx`)
- **Steps to Reproduce:** Open `/books/new`, leave the `دسته‌بندی` dropdown untouched (visually displaying `رمان و داستان`), fill other required fields, and click submit.
- **Expected Behavior:** Either render an explicit disabled empty placeholder (`یک دسته‌بندی انتخاب کنید`) so the user knows no category is selected, or initialize `categoryId` cleanly.
- **Actual Behavior:** Browser visually shows the first category option (`رمان و داستان`), while React state remains `categoryId = ""`, producing `"دسته‌بندی را انتخاب کنید."` on submit until the user changes the selection.
- **Severity:** `P3`
- **Root Cause:** `<Select label="دسته‌بندی">` lacked an initial empty `<option value="">` while form state initialized to `""`.
- **Fix Applied:** **Unresolved (Deferred).** Logged during final Step C.1 verification (`fd9ac75b/browser_sandbox/screenshots/step_42_shot_1.png`); non-blocking because selecting a category proceeds cleanly and validation prevents corrupt submission. Recommended low-risk follow-up: add an explicit disabled placeholder option to category `<Select>`.
