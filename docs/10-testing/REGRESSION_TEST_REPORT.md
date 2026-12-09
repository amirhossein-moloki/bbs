# BSS — Regression Test Report

**Date:** 2026-12-09  
**Scope:** Browser re-verification of all 22 fixed issues (`fd9ac75b`, `07040339`, `f0e9f199`), newly added regression tests, and full backend/frontend/OpenAPI/build verification gates executed after all code edits.

---

## 1. Post-Fix Internal-Browser Re-Verification

All fixed defects (`BUG-01` through `BUG-22`) were re-executed on `http://localhost:3000` inside fresh `browser` subagents using `Model: "inherit"`:

| Bug ID(s) | Verification Subagent | Workflow / Viewplates Re-Tested | Result |
|---|---|---|---|
| `BUG-01`, `BUG-19`, `BUG-20` | `fd9ac75b` (Lender) | `/books/new` (`15\|30` durations, cover upload Book #3, Persian inline validation, mobile sticky bar above bottom nav, `/my-books` clean tabs, toast `y=96px > 73px`, `/requests/[id]` without self-link). Uncovered minor `P3` `BUG-23`. | **Pass** |
| `BUG-12`, `BUG-15` | `fd9ac75b`, `07040339`, `f0e9f199` | Single `200` OTP verification, `429` retry countdown recovery (`f0e9f199/final_step_171.png`), clean `204` logout with zero `ERR_ABORTED`. | **Pass** |
| `BUG-03`, `BUG-13`, `BUG-14`, `BUG-20` | `07040339` (Borrower) | Unauth `/requests` -> `/auth?next=%2Frequests` -> post-login `/requests`; `/books` `حذف فیلترها` clears `q`; 404 single `<main>`; authenticated footer omits login; loan `/chats/[id]` direct link. | **Pass** |
| `BUG-02` | `07040339` (Borrower) | Loan #3 (`01a25a9a-5e76-708e-ba23-c160d77e6775`): Pay -> interactive `/payment/mock` -> `انصراف از پرداخت` -> `/payment/result` failed + retry -> `/payment/mock` confirm -> `/payment/result` paid -> `awaiting_handover` (zero `:8080` CORS/`405` errors). | **Pass** |
| `BUG-05`, `BUG-08`, `BUG-17`, `BUG-18`, `BUG-21`, `BUG-22` | `07040339` (Borrower) | Loan #3 `share_phone` before handover + `{ shared }` toast + toggle label; Latin `font-mono` tracking ref & Persian stepper digits; Fund/Platform fee split & refundable badges; Loan #2 centered cancel `<Select>` -> `200 cancelled`, `بازپرداخت‌شده` & `وجه بازگردانده شد`. | **Pass** |
| `BUG-09`, `BUG-10`, `BUG-11`, `BUG-18` | `fd9ac75b` (Lender) | Loan #3 handover start (`ارسال مجدد کد تحویل (۱۱۹ ثانیه)`, centered `CodeDialog`, no fake hint) -> confirm -> `active` (`مهلت بازگشت` × 3, `غیرقابل بازگشت پس از تحویل`, owner renewal copy gated cleanly). | **Pass** |
| `BUG-06`, `BUG-07`, `BUG-16` | `fd9ac75b`, `07040339`, `f0e9f199` | Desktop `1280px`, Tablet `768px`, Mobile `375px` layouts (`lg:` header collapse, admin collapsible `منوی مدیریت`, truncated UUIDs, single-line role badges, `scrollWidth <= clientWidth`), single native `<select>` chevrons (`svg=0`). | **Pass** |
| `BUG-03`, `BUG-05`, `BUG-06`, `BUG-20` | `f0e9f199` (Admin) | `/admin/login?next=%2Fadmin%2Fusers`, `/admin/users/[id]` suspended copy (no `AUTH_006`), empty ledger adjustment stays open with error, `/admin/audit-log` Persian labels, `/admin/disputes` claim updates `مسئول: مدیر آزمون` immediately. | **Pass** |

---

## 2. Automated Regression Suites Added

- **Backend (`api/tests/lending_flow.rs`):** Updated `lending_lifecycle_payment_codes_refund_and_reminders` and `cancel_after_payment_reverses_ledgers_once` to assert `awaiting_handover` actions include `share_phone`, `GET /api/v1/loans/:id` includes `conversation_id`, and refunded payments expose `refund_status: "refunded"`.
- **Frontend (`web/tests/regressions.test.tsx`):** Added 6 Vitest unit/component regression tests covering:
  1. `BUG-01`: `BookForm` only offers backend-supported `15` and `30` day durations.
  2. `BUG-02`: `paymentNavigationTarget` routes mock payment init to `/payment/mock` and external Zibal URLs externally.
  3. `BUG-03`: `safeNextPath` sanitizes `?next=` paths and blocks open redirects.
  4. `BUG-08` & `BUG-21`: `LoanActionsPanel` reads `{ shared }` on share-phone and sends enum reason on cancel.
  5. `BUG-12`: `AuthForm` guards duplicate OTP verify calls and formats `retry_after_seconds`.
  6. `BUG-22`: `status.payment("refunded")` and `status.refund("refunded")` return distinct Persian labels.

---

## 3. Final Automated Verification Gates (Post-Edit Observed Outputs)

All automated gates were re-run directly on the final workspace state (`api/`, `web/`, and `docs/06-api/openapi.yaml`):

### 3.1 Backend (`cd api`)
Commands: `cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test` -> **Exit `0`** (`0` clippy warnings):

| Test Binary / Suite | Passed | Failed | Ignored |
|---|---:|---:|---:|
| `unittests src/lib.rs` | 11 | 0 | 0 |
| `unittests src/bin/bss_admin.rs` | 4 | 0 | 0 |
| `tests/admin_management.rs` | 8 | 0 | 0 |
| `tests/auth_flow.rs` | 9 | 0 | 0 |
| `tests/lending_flow.rs` | 4 | 0 | 0 |
| `tests/reference_seed.rs` | 1 | 0 | 0 |
| Binary doc/stub targets (`main`, `bootstrap_admin`, `migrate`, `seed_references`, doctests) | 0 | 0 | 0 |
| **Total Rust Tests** | **37** | **0** | **0** |

### 3.2 Frontend & Production Build (`cd web`)
Commands: `npm run lint && npm run typecheck && npm run test && npm run build` -> **Exit `0`**:

- **ESLint (`npm run lint`):** Clean (`0` errors, `0` warnings).
- **TypeScript (`npm run typecheck`):** Clean (`tsc --noEmit` exited `0`).
- **Vitest v5.1.2 (`npm run test`):** `7 passed (7)` files, `54 passed (54)` tests (`0` failed, `0` skipped):
  - `tests/format.test.ts` (`9`)
  - `tests/admin.test.ts` (`9`)
  - `tests/domain-lending.test.ts` (`12`)
  - `tests/auth.test.ts` (`9`)
  - `tests/auth-form.test.tsx` (`4`)
  - `tests/regressions.test.tsx` (`6`)
  - `tests/admin-management.test.tsx` (`5`)
- **Production Build (`npm run build`):** Next.js `16.5.1` (Turbopack) compiled cleanly (`Compiled successfully in 351ms`, `Finished TypeScript in 1495ms`, `Generating static pages (15/15)` + all dynamic routes & `Proxy (Middleware)` built).

### 3.3 OpenAPI Specification (`docs/06-api/openapi.yaml`)
Command: `npx --yes @redocly/cli@1.34.5 lint docs/06-api/openapi.yaml` -> **Exit `0`**:
- **Status:** Valid (`Woohoo! Your API description is valid.`), `0` errors, `5` pre-existing warnings (`operation-2xx-response` / `operation-4xx-response` on `/payments/callback`, `/ws/conversations/{id}`, `/healthz`, `/readyz`).

---

## 4. Regression Verdict

No regressions were introduced by any of the 22 fixes across backend Rust tests (`37/37`), frontend Vitest tests (`54/54`), TypeScript/ESLint/Clippy static checks, Next.js production compilation, OpenAPI validation, or browser E2E re-verification. One minor UI polish item (`BUG-23`, category `<Select>` empty placeholder cue) remains open as documented in `BUG_REPORT.md`.
