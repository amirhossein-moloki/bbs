# Test Cases

Automation status is set during implementation. Each case lists preconditions, actions,
and expected results. Linked acceptance criteria in `ACCEPTANCE_CRITERIA.md`.

## Auth & Profile

| ID | Title | Precondition | Steps | Expected | AC |
|---|---|---|---|---|---|
| TC-01 | OTP happy path | new phone | request OTP → read mock code → verify | 200, cookies set, `onboarded:false`, user `pending_profile` | AC-01 |
| TC-02 | OTP expiry | challenge created, clock advanced 121s | verify correct code | 410 AUTH_002, no session | AC-02 |
| TC-03 | OTP lockout | challenge | submit wrong code 5× | 5th → 400 AUTH_004; challenge unusable | AC-02 |
| TC-04 | OTP resend limits | challenge | resend at 30s; resend 6×/hour | 409/429 with retry_after; 6th blocked | AC-02 |
| TC-05 | Refresh rotation | logged in | call refresh twice with old token | first 200 + new cookies; second 401 (reuse) | AC-03 |
| TC-06 | Reuse revokes session | logged in | reuse consumed refresh token | 401 AUTH_007; session revoked; all tokens cleared | AC-03 |
| TC-07 | Logout | logged in | logout → call `/me` | 204; `/me` 401; refresh 401 | AC-03 |
| TC-08 | Profile gate | logged in, no display name | create request/book | 400 PROFILE_001 on both | AC-04 |
| TC-09 | Public privacy | two users | GET /users/:id and book detail | no phone anywhere; 404 for private fields | AC-04 |

## Books

| ID | Title | Precondition | Steps | Expected | AC |
|---|---|---|---|---|---|
| TC-10 | Create book | active user | valid payload + 1 image | 201, active, cover set, visible in search | AC-05 |
| TC-11 | Image validation | active user | upload 6 MB / .gif / renamed .png | 400 BOOK_002/UPLOAD_001, no attachment | AC-05 |
| TC-12 | Image count | book with 3 images | add 4th | 400 BOOK_003 | AC-05 |
| TC-13 | Edit blocked on loan | book has awaiting_handover loan | PATCH terms | 409 BOOK_004 | AC-06 |
| TC-14 | Pause/remove guard | book has active loan | pause, remove | both 409 BOOK_004; after completion succeed | AC-06 |
| TC-15 | Persian normalization | books titled with ي/ك variants | search Persian equivalent | all matches returned | AC-07 |
| TC-16 | Filters/limits | 25 books across categories | filter+page, limit=100 | correct pagination; 400 BOOK_006 for limit>50 | AC-07 |
| TC-17 | Detail/SEO/no-phone | book available | GET detail HTML | SSR content, JSON-LD, no phone; borrowed → no CTA | AC-08 |

## Requests & Loans

| ID | Title | Precondition | Steps | Expected | AC |
|---|---|---|---|---|---|
| TC-18 | Create request | active borrower, available book | request | 201 pending, expires +48h, conversation created, owner notified | AC-09 |
| TC-19 | Duplicate request | pending exists | request same book | 409 REQ_004 | AC-09 |
| TC-20 | Own book | owner | request own book | 400 REQ_002 | AC-09 |
| TC-21 | Loan limit | borrower with 2 non-terminal loans | request | 409 REQ_003 | AC-09 |
| TC-22 | Borrower cancel | pending request | cancel | 200 cancelled; owner notified | AC-09 |
| TC-23 | Accept atomic | 3 pending requests on one book | accept one; also fire parallel accepts | one loan; others expired; second accept 409 | AC-10 |
| TC-24 | Reject | pending request | reject | 200 rejected; only that request | AC-10 |
| TC-25 | Payment success | awaiting_payment | pay via mock; verify callback | paid once; ledger fund/platform = split; loan awaiting_handover | AC-11 |
| TC-26 | Duplicate callback | paid payment | replay callback/verify 3× | 200 idempotent; ledger unchanged | AC-12 |
| TC-27 | Payment failure | awaiting_payment | simulate failure; retry succeeds | loan still awaiting_payment; new attempt; then paid | AC-12 |
| TC-28 | Deadline enforcement | loan deadline passed | init payment | 409 PAY_001; job expires loan | AC-12, AC-18 |
| TC-29 | Handover code failures | paid loan | start, enter wrong 5×; resend before cooldown; wait expiry | 5th CODE_003; cooldown CODE_004; expired CODE_002 | AC-13 |
| TC-30 | Handover role | paid loan | borrower calls start/confirm | 403/409 CODE_005 | AC-13 |
| TC-31 | Handover success | paid loan | owner start; enter correct | loan active, due_date = handover+15/30, code consumed | AC-13 |
| TC-32 | Return success | active loan | borrower start; enter owner code | completed, returned_at set, stats updated, ratings unlocked | AC-16 |
| TC-33 | Return role | active loan | owner confirms return | CODE_005 | AC-16 |
| TC-34 | Renewal rules | active, no renewal | borrower request → owner approve; second request | due +15d once; second RENEW_001; non-owner approve RENEW_003 | AC-17 |
| TC-35 | Refund + reversal | paid, awaiting_handover | borrower cancels | refund completed; fund/platform reversed; loan cancelled | AC-20 |
| TC-36 | Refund failure queue | paid, pre-handover | simulate refund failure ×3 | refund manual_required; admin notification; no ledger double entry | AC-20 |
| TC-37 | No refund after handover | active loan | cancel | 409 REFUND_001 | AC-14, AC-20 |

## Jobs, Ratings, Disputes

| ID | Title | Precondition | Steps | Expected | AC |
|---|---|---|---|---|---|
| TC-38 | Reminder idempotency | active loan at D-2 | run job twice | one SMS + one in-app; second no-op | AC-19 |
| TC-39 | Expiry jobs | pending 49h; unpaid 25h | run job | both expired; book released; notifications once | AC-18 |
| TC-40 | Rating once | completed loan | both rate; repeat | 201 each; duplicate RATE_002; profile average correct | AC-21 |
| TC-41 | Rating state/window | active loan; completed 31d ago | rate | RATE_001; RATE_003 | AC-21 |
| TC-42 | Dispute windows | active and completed 8d ago | open dispute on both | active 201; old 409 DISP_002 | AC-22 |
| TC-43 | Duplicate dispute | open dispute | open another | 409 DISP_003 | AC-22 |
| TC-44 | Evidence privacy | dispute with evidence | outsider/or non-participant fetch URL | 403/404; signed URL only for participants | AC-22 |
| TC-45 | Decision cap | open dispute, cap 10,000,000 | decide 12,000,000 | 422 DISP_004; valid amount succeeds | AC-23 |
| TC-46 | Payout ledger | resolved_compensated | admin records payout | fund `compensation_out` entry; balance decreases; audited | AC-23 |
| TC-47 | Notifications | events across flow | list, mark read, unread count | correct items; SMS only for allowed events; logs written | AC-24 |

## Chat, Admin, Security

| ID | Title | Precondition | Steps | Expected | AC |
|---|---|---|---|---|---|
| TC-48 | Chat participant only | request with 2 users | outsider read/send | 403/404; participants succeed | AC-25 |
| TC-49 | WS + fallback | two clients | send via WS; drop WS and send via REST | realtime event; polling retrieves missed message | AC-25 |
| TC-50 | Chat closed + report | cancelled loan | send message; report | 409 CONFLICT_001; report creates support item; support view audited | AC-26 |
| TC-51 | Role matrix | one account per role | call every admin endpoint | allowed succeed; denied 403 + audit | AC-27 |
| TC-52 | Suspend effects | user with active loan | suspend; attempt actions | new actions 403 AUTH_006; existing loan visible; sessions revoked | AC-28 |
| TC-53 | Settings validation | admin | set split 120%; valid 70%; audit | 400; 200; audit shows before/after; old payment snapshot unchanged | AC-29 |
| TC-54 | Ledger integrity | payments/refunds data | re-sum, attempt update/delete via API, export | sum matches; no mutation endpoints; CSV valid | AC-30 |
| TC-55 | Phone share | accepted loan | share; revoke; check counterparty/public | visible only to counterparty; public unchanged; logged | AC-31 |
| TC-56 | Audit coverage | admin mutations | perform all listed actions | one audit row each with actor/target/reason/IP | AC-32 |
| TC-57 | Rate limits | any client | exceed global/auth/upload/chat limits | 429 + Retry-After; limits configurable | — |

## End-to-End

| ID | Title | Scenario | Expected | AC |
|---|---|---|---|---|
| TC-58 | Happy path | signup → list → search → request → accept → pay → handover → return → rate | every screen and notification correct; ledger balanced | AC all |
| TC-59 | Refund path | accept → pay → cancel pre-handover → verify refund | refund completed; ledgers reversed; UI shows refunded | AC-20 |
| TC-60 | Dispute path | return with damage → dispute → decision → payout record | case resolved; fund outflow; both notified | AC-22, AC-23 |

## Test Data Notes

- Use distinct phone ranges per test suite (e.g., `0912000xxxx`).
- Clock injection for TTL/expiry; never real sleeps.
- Mock providers record sends to an in-memory buffer for assertions.
- Each test asserts at least one negative path for its feature.
