# BSS — End-to-End (E2E) Browser Test Results

**Execution Date:** 2026-12-09  
**Method:** Built-in internal `browser` subagents (`04b96979`, `ef9afa25`, `2a0da7ba`, `c67e3e21`, `fd9ac75b`, `07040339`, `f0e9f199`) against `http://localhost:3000` (all origins confirmed via `BROWSER_HOST_FACTS`: visited `http://localhost:3000`, `blocked_origins: none`).

## 1. Execution Summary

| Metric | Count / Result | Notes |
|---|---|---|
| **Browser E2E Scenarios Executed** | **63** | Across Public/Auth (`14`), Lender (`14`), Borrower (`15`), Admin/Support (`14`), Responsive/UI (`6`) |
| **Passed (Final Post-Fix State)** | **62** | Verified in browser after code fixes (`fd9ac75b`, `07040339`, `f0e9f199`) |
| **Passed with Minor `P3` Defect Open** | **1** | `E2E-LND-02` (`BUG-23` P3: empty category placeholder visually displays first option until changed) |
| **Failed (Final Post-Fix State)** | **0** | 22 bugs uncovered in Round 1/2 were fixed and re-verified in browser (`BUG_REPORT.md`) |
| **Untested / Mock-Bounded Scenarios** | **6** | Explicitly excluded from pass counts (§5 below) |

---

## 2. Coordinated Lending Lifecycle Results

Three full real-API lending lifecycles were driven end-to-end across independent `Lender` (`0930***0001`) and `Borrower` (`0930***0002`) browser sessions, with `Admin` (`0930***0003`) inspection:

1. **Loan #1 (`01a25a67-7828-700d-830a-d44dba81a159`) — Happy Path + Negative Code + Renewal + Ratings + Reject (Book #2)**
   - Lender created Book #1 (`01a25a5f-c945-72d1-a949-105a51b6d16b`, `شازده کوچولو — آزمون امانت`) and Book #2 (`01a25a61-3cff-76f6-93a7-6f53e9f131d5`, `بوف کور — آزمون رد درخواست`).
   - Borrower requested both; Lender rejected Request #2 on Book #2 and accepted Request #1 on Book #1 (`awaiting_payment`).
   - Borrower completed 20,000 Toman (`200000` IRR) mock payment (`awaiting_handover`).
   - Lender tested wrong handover code rejection (`400`) followed by valid 6-digit handover code (`active`, `due_date: 2027-01-08`).
   - Bilateral chat persistence and per-loan phone sharing (`POST /loans/:id/share-phone`) verified.
   - Borrower requested a 15-day renewal (`200`); Lender approved (`200`, extended `due_date: 2027-01-23`).
   - Borrower tested wrong return code rejection (`400`, attempt counter `4`) followed by valid 6-digit return code (`completed`).
   - Both sides submitted mutual 5-star reviews (`201`); duplicate rating CTA disappeared; public profile updated (`۱ امانت تکمیل‌شده`, `۵ از ۵`) with zero phone exposure.
   - Admin verified resulting database-backed user stats in `/admin/users/[id]`: Borrower showed `completed_loans: 1, on_time_returns: 1, avg_rating: 5`; Lender showed `completed_loans: 0, avg_rating: 5 (۱)` (consistent with `PROFILE_STATS_SQL` counting borrower completions in `api/src/repositories/users.rs`).

2. **Loan #2 (`01a25a7f-bc13-729d-a96b-92b8548b7848`) — Paid Pre-Handover Cancellation, Full Refund UI & Ledger Integrity**
   - Borrower created and paid Loan #2 (`01a25a7f-bc15-77f4-bc47-6cd902a3abc1`, `200000` IRR -> `paid`).
   - Initial free-text cancel surfaced `BUG-21` (`400 VALIDATION_001`) and `BUG-22` (refunded loan displayed `ناموفق` / `بدون بازگشت`).
   - After fixes, Borrower selected `<Select>` cancellation reason (`mutual` / `no_show` / `other`), submitted `POST /cancel` -> `200` (`status: cancelled`, `refund_status: completed`).
   - PostgreSQL audit confirmed exact append-only double-entry reversal: `fund_ledger` (`+150000` / `-150000`, sum `0`), `platform_ledger` (`+50000` / `-50000`, sum `0`), `refunds.status = 'completed'`, `payments.status = 'refunded'`.
   - Post-fix browser inspection confirmed `بازپرداخت‌شده`, `وجه بازگردانده شد`, and `"هزینهٔ مشارکت پرداخت‌شده به حساب شما بازگردانده شد."` (`07040339` `step_122_shot_1.png`).

3. **Loan #3 (`01a25a9a-5e76-708e-ba23-c160d77e6775`) — Post-Fix Book #3 (15-Day) + Interactive `/payment/mock` Fail/Retry/Confirm + Handover Cooldown**
   - Lender uploaded `book-cover-15d.png` (`01a25a99-e2b6-73a0-8823-046ad5fb130d`) and created 15-day Book #3 (`01a25a99-e290-700a-bc4e-b6071fe3671a`), then accepted Request #4.
   - Borrower clicked Pay -> navigated cleanly to interactive `/payment/mock` -> clicked `انصراف از پرداخت` -> `/payment/result` failed with retry button -> clicked retry -> confirmed mock payment -> `/payment/result` paid -> Loan #3 `awaiting_handover` with zero CORS/`405` `:8080` console errors.
   - Lender started handover -> verified disabled resend cooldown button `ارسال مجدد کد تحویل (۱۱۹ ثانیه)`, centered `CodeDialog` without misleading sample digits -> confirmed handover -> Loan #3 `active` (`due_date: 2027-01-08` / `۱۸ دی ۱۴۰۵`) with `مهلت بازگشت`, `غیرقابل بازگشت پس از تحویل`, and owner-appropriate renewal copy.

---

## 3. Role-by-Role Detailed Matrix

### 3.1 Public, Unauthenticated & Auth Foundation (`14 / 14` Passed Post-Fix)

| ID | Scenario | Final Result | Verified Evidence |
|---|---|---|---|
| `E2E-PUB-01` | SSR Landing `/` without rate-limit `429` | Pass | `04b96979/final_step_2.png` (after `BUG-04` fix) |
| `E2E-PUB-02` | Public guide & legal pages (`/how-it-works`, `/lending-rules`, `/fund-rules`, `/terms`, `/privacy`) | Pass | Sub-Agent B (`2a0da7ba`) |
| `E2E-PUB-03` | `/books` search, Persian ي/ك matching, city/category/condition/sort filters | Pass | `04b96979/final_step_13.png`, `07040339` `step_22_shot_1.png` |
| `E2E-PUB-04` | `/books` `حذف فیلترها` clears search query `q` as well as filters | Pass | `07040339` `step_22_shot_1.png` (`BUG-13` fix) |
| `E2E-PUB-05` | Public `/books/[id]` availability badges, conditions, zero phone leak | Pass | `2a0da7ba/final_step_49.png` |
| `E2E-PUB-06` | Public `/users/[id]` ratings & completed count without private PII | Pass | `fd9ac75b`, `2a0da7ba` |
| `E2E-AUTH-01` | Unauth access to `/requests` & `/admin/users` redirects preserving `?next=` & restores target post-login | Pass | `07040339`, `f0e9f199` (`BUG-03` fix) |
| `E2E-AUTH-02` | Empty/invalid mobile validation (`novalidate` Persian inline errors) | Pass | `fd9ac75b`, `ef9afa25` (`BUG-20` fix) |
| `E2E-AUTH-03` | Wrong OTP rejection + cooldown & hourly `429` retry countdown message | Pass | `ef9afa25`, `f0e9f199` (`BUG-12` fix) |
| `E2E-AUTH-04` | Valid 6-digit OTP entry fires single `verify` request (`200`, no duplicate `429`) | Pass | `fd9ac75b`, `07040339` (`BUG-12` fix) |
| `E2E-AUTH-05` | `/onboarding` profile completion requirement & flow | Pass | `ef9afa25`, `2a0da7ba` |
| `E2E-AUTH-06` | Account & Admin `POST /logout` returns clean `204` with zero `net::ERR_ABORTED` | Pass | `fd9ac75b`, `07040339`, `f0e9f199` (`BUG-15` fix) |
| `E2E-AUTH-07` | Unknown book/user/route renders single `<main>` 404 page cleanly | Pass | `07040339` (`BUG-14` fix) |
| `E2E-AUTH-08` | Authenticated footer hides redundant login CTA; independent role sessions isolated | Pass | `07040339` (`BUG-20` fix) |

### 3.2 Sub-Agent A — Lender (`13` Full Pass + `1` Pass w/ Open `P3` Defect)

| ID | Scenario | Final Result | Notes & Evidence |
|---|---|---|---|
| `E2E-LND-01` | Profile view/edit, valid avatar upload, oversized/invalid file rejection | Pass | `ef9afa25` |
| `E2E-LND-02` | `/books/new` validation, Persian inline errors, `15|30` day duration options (`BUG-01` fixed); empty category placeholder visual cue (`BUG-23` open P3) | Pass w/ P3 | `fd9ac75b/final_step_51.png`, `fd9ac75b` `step_42_shot_1.png` |
| `E2E-LND-03` | Cover image upload (`book-cover-15d.png`) & Book #3 creation | Pass | `fd9ac75b/final_step_51.png` |
| `E2E-LND-04` | `/books/[id]/edit`, `/my-books` clean horizontal tabs (`overflow-y-hidden`), pause/edit guard on active loan | Pass | `fd9ac75b` `step_79_shot_1.png`, `ef9afa25` |
| `E2E-LND-05` | Incoming request notification, `/requests/[id]` details (no redundant self-link) | Pass | `fd9ac75b` (`BUG-20` fix) |
| `E2E-LND-06` | Reject Request #2 on Book #2 -> book stays `available`, status `rejected` | Pass | `ef9afa25` |
| `E2E-LND-07` | Accept Request #1 (Loan #1) & Request #4 (Loan #3) -> `awaiting_payment` | Pass | `ef9afa25`, `fd9ac75b` |
| `E2E-LND-08` | Pre-handover loan view shows `fee split`, `refundable` badge, & Loan #2 `refunded` status | Pass | `ef9afa25`, `07040339` `step_122_shot_1.png` |
| `E2E-LND-09` | Handover start cooldown timer (`۱۱۸–۱۲۰ ثانیه`), centered `CodeDialog`, wrong code error, valid confirm -> `active` | Pass | `fd9ac75b/final_step_150.png`, `fd9ac75b/final_step_172.png` |
| `E2E-LND-10` | Active loan displays `مهلت بازگشت` (`3` sections), owner renewal UI omits borrower CTA, approves Loan #1 15-day extension | Pass | `fd9ac75b/final_step_172.png`, `ef9afa25/final_step_163.png` |
| `E2E-LND-11` | Lender chat messaging & per-loan phone sharing | Pass | `ef9afa25` |
| `E2E-LND-12` | Return completion visible on Loan #1, 5-star borrower rating + `ثبت امتیاز` removed | Pass | `ef9afa25/final_step_179.png`, `ef9afa25/final_step_193.png` |
| `E2E-LND-13` | Notifications feed & unread badge clear | Pass | `ef9afa25` |
| `E2E-LND-14` | Settings/profile view & clean logout | Pass | `fd9ac75b` |

### 3.3 Sub-Agent B — Borrower (`15 / 15` Passed Post-Fix)

| ID | Scenario | Final Result | Evidence |
|---|---|---|---|
| `E2E-BRW-01` | Onboarding & `/dashboard` summary | Pass | `2a0da7ba` |
| `E2E-BRW-02` | Browse `/books` & search/filter/reset `q` | Pass | `07040339` `step_22_shot_1.png` |
| `E2E-BRW-03` | Open book detail, read conditions, verified lender rating | Pass | `2a0da7ba/final_step_49.png` |
| `E2E-BRW-04` | Submit lending request & view pending/rejected state | Pass | `2a0da7ba` |
| `E2E-BRW-05` | View accepted request -> navigate to awaiting payment loan | Pass | `07040339/final_step_28.png` |
| `E2E-BRW-06` | Interactive `/payment/mock`: cancel/fail -> `/payment/result` failed -> retry -> confirm -> paid | Pass | `07040339` `step_129_shot_1.png`, `step_134_shot_1.png`, `step_134_shot_2.png`, `step_138_shot_1.png`, `07040339/final_step_143.png` |
| `E2E-BRW-07` | Loan detail shows Fund & Platform fee split rows, Latin `font-mono` payment ref, Persian stepper digits | Pass | `07040339` `step_49_shot_1.png` |
| `E2E-BRW-08` | Pre-handover cancel `<Select>` (`mutual|no_show|other`) + refunded UI (`بازپرداخت‌شده`) + Postgres 0-sum ledgers | Pass | `07040339` `step_45_shot_1.png`, `07040339/final_step_111.png`, `step_122_shot_1.png` |
| `E2E-BRW-09` | Handover receipt & `awaiting_handover` `share_phone` action + accurate toast/toggle | Pass | `07040339` `step_43_shot_2.png` (`BUG-08` fix) |
| `E2E-BRW-10` | Active loan `مهلت بازگشت` & non-refundable post-handover state | Pass | `2a0da7ba/final_step_93.png`, `2a0da7ba/final_step_122.png` |
| `E2E-BRW-11` | Direct `/chats/[id]` link, persistent chat thread, & per-loan phone sharing | Pass | `2a0da7ba`, `07040339` |
| `E2E-BRW-12` | Request 15-day loan extension -> approved `due_date: 2027-01-23` | Pass | `2a0da7ba` |
| `E2E-BRW-13` | Initiate return, test wrong code rejection (`attempts_remaining: 4`), confirm valid code -> `completed` | Pass | `2a0da7ba/final_step_157.png` |
| `E2E-BRW-14` | Submit 5-star lender rating -> blocked duplicate CTA -> profile stats updated | Pass | `2a0da7ba/final_step_165.png`, `2a0da7ba/final_step_192.png` |
| `E2E-BRW-15` | Notifications & clean `204` logout | Pass | `07040339` |

### 3.4 Sub-Agent C — Administrator & Support RBAC (`14 / 14` Passed Post-Fix)

| ID | Scenario | Final Result | Evidence |
|---|---|---|---|
| `E2E-ADM-01` | Non-admin user blocked (`403 AUTH_008`) on `/admin/login`; unauth `/admin/users` preserves `?next=` | Pass | `c67e3e21`, `f0e9f199` `step_14_shot_1.png` |
| `E2E-ADM-02` | Support Staff (`0930***0004`) routed to `/forbidden?from=admin` when accessing restricted pages | Pass | `c67e3e21`, `f0e9f199` |
| `E2E-ADM-03` | Admin dashboard stats & responsive drawer navigation | Pass | `f0e9f199/final_step_32.png` |
| `E2E-ADM-04` | Real-API `/admin/users` search, detail view, suspend/unsuspend + Persian suspended copy (no raw `AUTH_006`) | Pass | `c67e3e21`, `f0e9f199/final_step_32.png` |
| `E2E-ADM-05` | Real-API `/admin/admins` create, `409` duplicate phone guard, role edit (`بررسی‌کنندهٔ اختلاف` single-line), disable/enable | Pass | `f0e9f199` `step_56_shot_1.png`, `step_56_shot_2.png` |
| `E2E-ADM-06` | Member-to-admin promotion from `/admin/users/[id]` + deactivation cleanup | Pass | `c67e3e21`, `f0e9f199` |
| `E2E-ADM-07` | Real DB profile verification of Loan #1 Borrower & Lender completions/ratings in `/admin/users/[id]` | Pass | `f0e9f199` |
| `E2E-ADM-08` | `/admin/books` moderation queue UI (mock data) + table responsiveness | Pass | `f0e9f199` `step_72_shot_1.png`, `step_72_shot_2.png` |
| `E2E-ADM-09` | `/admin/loans` inspection view (mock data) + truncated UUIDs & compact columns | Pass | `f0e9f199` |
| `E2E-ADM-10` | `/admin/disputes` claim (`مسئول: مدیر آزمون` immediate display), centered decide/payout dialogs (`max-h-[90dvh]`) | Pass | `f0e9f199` `step_92_shot_2.png`, `c67e3e21/final_step_105.png` |
| `E2E-ADM-11` | `/admin/settings` fee split & policy settings form (mock data) | Pass | `c67e3e21` |
| `E2E-ADM-12` | `/admin/ledgers/fund` & `/platform` read-only sums + empty adjustment validation keeps dialog open | Pass | `f0e9f199` `step_80_shot_1.png`..`step_80_shot_3.png` |
| `E2E-ADM-13` | `/admin/audit-log` Persian entity/action labels + single native `<select>` chevron | Pass | `f0e9f199` `step_97_shot_1.png`, `f0e9f199` `step_153_shot_1.png` |
| `E2E-ADM-14` | `/admin/sms-logs` inspection, clean `204` logout, OTP `429` retry recovery | Pass | `f0e9f199` `step_102_shot_1.png`, `f0e9f199/final_step_171.png` |

### 3.5 Responsive, Visual & Browser Health (`6 / 6` Passed Post-Fix)

| ID | Check | Result | Evidence |
|---|---|---|---|
| `E2E-RWD-01` | Desktop `1280px` public, app, & admin layouts | Pass | `fd9ac75b/final_step_8.png`, `07040339`, `f0e9f199` `step_56_shot_1.png` |
| `E2E-RWD-02` | Tablet `768px` main header collapse (`lg:`), admin collapsible drawer, zero horizontal overflow | Pass | `07040339` `step_65_shot_1.png`, `f0e9f199/final_step_143.png` |
| `E2E-RWD-03` | Mobile `375px` sticky bottom bar clearance above bottom nav, compact cards, zero horizontal overflow | Pass | `fd9ac75b/final_step_79.png`, `07040339` `step_73_shot_1.png`, `f0e9f199` `step_66_shot_1.png` |
| `E2E-RWD-04` | Centered opaque dialogs & single native `<select>` chevrons across Safari/Chromium | Pass | `fd9ac75b/final_step_150.png`, `07040339` `step_45_shot_1.png`, `f0e9f199` `step_153_shot_1.png` |
| `E2E-RWD-05` | Toasts clear sticky navbar (`y=96px > 73px`); Jalali dates, Persian digits & `font-mono` IDs | Pass | `fd9ac75b/final_step_127.png`, `07040339` `step_49_shot_1.png` |
| `E2E-RWD-06` | Clean console/network (zero uncaught errors, zero `:8080` CORS, zero logout `ERR_ABORTED`) | Pass | Observed across `fd9ac75b`, `07040339`, `f0e9f199` |

---

## 4. Infrastructure & Log Checks

- **PostgreSQL Loan #2 Ledger Balance Check:** Confirmed `fund_ledger` (`+150000`, `-150000`, sum `0`), `platform_ledger` (`+50000`, `-50000`, sum `0`), `refunds.status = 'completed'`, `payments.status = 'refunded'`.
- **Browser Console/Network Logs:** Initial Round 1/2 errors (`429` OTP double-submit, CORS/`405` on `:8080` mock callback `_rsc`, `net::ERR_ABORTED` on logout) were eliminated and confirmed clean during Step C retests (`fd9ac75b`, `07040339`, `f0e9f199`).

---

## 5. Untested / Mock-Bounded Limitations

1. **Zibal Real Sandbox Payment (`PAYMENT_PROVIDER=mock`):** Interactive mock gateway fail/retry/confirm and backend callback idempotency ran locally; real Zibal merchant redirect & IP verification were not executed (no sandbox merchant credentials configured).
2. **Melipayamak Real SMS Delivery (`SMS_PROVIDER=mock`):** SMS code dispatches were stored offline and retrieved via local test endpoint (`APP_ENV=local`); telecom delivery was not tested.
3. **WebSocket Real-Time Upgrade (`NEXT_PUBLIC_CHAT_WS_URL` unset):** Bidirectional chat worked and persisted via REST + polling; WS upgrade handshake/reconnect was tested in Rust integration/REST rather than live browser WS.
4. **Long-Horizon Scheduled Jobs:** 24h payment timeout, 48h request expiry, and D-2/D0/D+3/D+7 reminder timing were verified via automated Rust integration tests (`expiry_jobs_expire_unpaid_loans_and_stale_requests`, `lending_lifecycle_payment_codes_refund_and_reminders`) rather than waiting real wall-clock days in the browser.
5. **Mock Admin Operational Modules & Member Disputes:** `/disputes*` and `/admin/{books,loans,disputes,settings,ledgers/*,audit-log,sms-logs}` remain backed by `web/server/mock/admin.ts` (`T-040`/`T-045` pending); UI workflows passed against mock state, not Postgres admin operational tables.
6. **Open Minor `P3` Defect:** `BUG-23` (`/books/new` category `<Select>` visually displays `رمان و داستان` while initial React state `categoryId` is `""`).
