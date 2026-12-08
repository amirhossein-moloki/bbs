# Edge Cases and States

Status: Approved analysis · Date: 2026-12-08 · Page IDs: `PAGE_INVENTORY.md` · Error
codes: `04-architecture/ERROR_HANDLING.md`.

This catalog defines required page behavior for non-happy paths. It does not add business
rules; it applies existing rules (F-01…F-22, AGENTS invariants, API contract) at the UI
layer. Server state is authoritative in every case.

## 1. Universal State Model

| State | Requirement | Never |
|---|---|---|
| Loading | Skeletons that preserve layout; critical actions disabled until data loads | Show zeros as real data or enabled actions before `actions` load |
| Empty | Explain why empty and offer the next legitimate action | Imply failure or fabricate counts |
| Error (4xx) | Map `error.code` → Persian message; keep usable context | Dump raw provider/SQL/stack |
| Error (5xx) | Retry + `request_id` under «کد پیگیری» | Retry automatically in a loop |
| Rate limited (429) | Disable action until `retry_after_seconds`; show countdown | Allow repeated clicks |
| Unauthorized (401) | One silent refresh, retry once, else AUTH-01?next=… | Infinite refresh loop |
| Forbidden (403) | In-place notice or SYS-02; no data fetch | Reveal protected data |
| Not found/private (404) | SYS-01, indistinguishable from missing | Confirm existence |
| Pending/processing | Explicit processing state + safe refresh/poll | Optimistic success |
| Disabled | Visible reason (state/role/deadline) | Silent disappearance without explanation |
| Read-only | Banner with reason; controls replaced by state | Editable-looking dead controls |
| Offline | Restore-on-reconnect message; REST fallback for chat | Lose unsent text silently |

Global rules: all mutations are idempotent or guarded against double-submit; every page
has a recovery path; dates Jalali + Tehran; amounts IRR → Toman; no PII in URLs/logs.

## 2. Authentication and Session

| Case | Surface | Expected behavior | Code/state |
|---|---|---|---|
| Invalid phone format | AUTH-01 | Inline field error; no request sent | AUTH_001 |
| Code expired (120 s) | AUTH-01 | Show expired, enable resend, keep phone | AUTH_002 |
| Wrong code | AUTH-01 | Remaining attempts shown; input cleared | AUTH_003 |
| 5th wrong attempt | AUTH-01 | Challenge invalidated; restart flow | AUTH_004 |
| Resend before 60 s | AUTH-01 | Disabled with countdown | client timer |
| 5 sends/hour / IP limit | AUTH-01 | Blocked with retry time | AUTH_005 |
| SMS provider down | AUTH-01 | Error + retry; challenge handling per API | SMS_001 |
| Login for suspended phone | AUTH-01 | No session; suspended screen/notice | AUTH_006 |
| Non-admin on ADM-01 | ADM-01 | Denied; no session; audit | AUTH_008 |
| Existing session on `/auth` | AUTH-01 | Redirect to USR-01/ADM-02 | — |
| Access expired | any protected | Silent refresh once; retry page | AUTH_007 on failure |
| Refresh reuse/theft | any protected | Revoke session, clear cookies, AUTH-01 | AUTH_007 |
| Logout then back button | USR-02 | No cached private data; server rejects | AUTH_007 |
| CSRF header/origin missing | mutations | 403 notice; no mutation | AUTH_009 |
| Suspended mid-session | any protected | Sessions revoked; SYS-03 | AUTH_006 |

## 3. Profile and Account

| Case | Surface | Expected behavior | Code |
|---|---|---|---|
| Name <2 or >40 | AUTH-02/USR-02 | Field error; no save | PROFILE_001 |
| Invalid image / >5 MB | USR-02 | Reject with format guidance | PROFILE_002 |
| Storage failure | USR-02 | Retry; previous avatar kept | UPLOAD_001 |
| Deactivate with non-terminal loan | USR-02 | Blocked with explanation | PROFILE_003 |
| Deactivate with no obligations | USR-02 | Confirm; session ends; no hard delete (OQ-09) | — |
| Incomplete profile opens lending page | PUB-03/BOOK-02 | Redirect AUTH-02?next=… | PROFILE_001 on API |
| Phone change attempt | USR-02 | Not available; masked phone read-only | — |
| Session list unavailable | USR-02 | Section marked unavailable (G-02), not mocked | — |

## 4. Books and Listings

| Case | Surface | Expected behavior | Code |
|---|---|---|---|
| 0 results | PUB-02 | Empty state + clear filters | — |
| Invalid filter value | PUB-02 | Keep filters; show error | BOOK_006 |
| Book on loan/paused/removed | PUB-03 | Detail state; request action absent | — |
| Book removed/hidden | PUB-03 | 404/SYS-01 for non-owner | BOOK_007 |
| Owner opens own book | PUB-03/BOOK-04 | Management affordances, no request | — |
| Own-book request attempt | PUB-03 | CTA hidden; API rejects if forced | REQ_002 |
| Book conflict at accept time | LOAN-01/02 | Conflict + refresh | BOOK_004 |
| 30 active listings | BOOK-02 | Block create with limit guidance | BOOK_005 |
| Invalid image type/size | BOOK-02/03 | Reject file, keep form | BOOK_002 |
| 4th image | BOOK-02/03 | Blocked | BOOK_003 |
| Delete last image | BOOK-03 | Blocked (≥1 image) | BOOK_001 |
| Edit/pause/remove while on loan | BOOK-03/04 | Disabled + reason; forced attempt rejected | BOOK_004 |
| Upload fails after creation | BOOK-02 | Retry upload; draft handling TBD | UPLOAD_001 |
| Missing category/city options | filters/forms | Blocked with retry; no hardcoded taxonomy | G-01 |
| Duplicate submit | BOOK-02 | Single creation; disable while pending | — |

## 5. Requests and Acceptance

| Case | Surface | Expected behavior | Code |
|---|---|---|---|
| Book unavailable | PUB-03 | No request CTA; forced attempt rejected | REQ_001 |
| Borrower at 2 non-terminal loans | PUB-03 | Explain limit; CTA disabled | REQ_003 |
| Existing open request for book | PUB-03 | Link to existing request instead of new | REQ_004 |
| Request handled/expired by another actor | LOAN-01/02 | Refresh to terminal state | REQ_005/006 |
| Two owners? (impossible: one owner) | — | — | — |
| Two accept attempts | LOAN-01/02 | First wins; second conflict; other requests auto-rejected | REQ_006 |
| Pending request reaches 48 h | LOAN-01/02 | Job marks expired; page refresh shows terminal | — |
| Borrower cancels pending | LOAN-01/02 | Terminal cancelled; no refund needed | REQ_005 |
| Cancel after paid, pre-handover | LOAN-04 | Cancel + refund processing | REFUND_001 only post-handover |
| Non-participant opens request | LOAN-02 | 404 | NOT_FOUND_001 |
| Accept then payment deadline 24 h | LOAN-04/FIN-01 | Countdown; expiry job cancels | PAY_001 |

## 6. Payment and Refund

| Case | Surface | Expected behavior | Code |
|---|---|---|---|
| Pay after 24 h deadline | LOAN-04 | Blocked; display expiry | PAY_001 |
| Pay twice | LOAN-04/FIN-01 | Existing/paid state; no double charge | PAY_002 |
| Already paid on refresh | LOAN-04 | Show paid state | PAY_002 |
| Gateway unreachable | LOAN-04 | Error + retry while deadline allows | PAY_003 |
| Verification fails | FIN-01 | Failed state, retry/support; no paid claim | PAY_004 |
| Payment state invalid | LOAN-04 | Action hidden/rejected | PAY_005 |
| Callback duplicated | server | Idempotent by track id; one ledger split | — |
| Callback `success` forged | FIN-01 | Ignored; server verification authoritative | — |
| Query says failed, server paid | FIN-01 | Show paid (server wins) | — |
| Refund after handover | LOAN-04 | Blocked | REFUND_001 |
| Second refund | LOAN-04/ADM-07 | Rejected/idempotent | REFUND_002 |
| Refund provider failure | LOAN-04 | Processing/failed + support | REFUND_003 |
| Partial refund request | — | Not supported; exact reversal only | — |
| Fee/split changed after payment | LOAN-04/ADM | Payment row snapshot unchanged | — |
| Deadline boundary exactly 24 h | LOAN-04 | Server time decides; UI does not enable early/late | — |

## 7. Custody Codes, Handover, Return

| Case | Surface | Expected behavior | Code |
|---|---|---|---|
| Start code before state | LOAN-04 | Action hidden; forced attempt rejected | CODE_005 |
| Wrong actor starts/confirms | LOAN-04 | Action absent; API rejects | CODE_005 |
| Resend within 120 s | LOAN-04 | Disabled with countdown | CODE_004 |
| 3 resends/hour | LOAN-04 | Blocked with retry time | CODE_004 |
| Code expires (10 min) | LOAN-04 | Expired state; resend | CODE_002 |
| Wrong code | LOAN-04 | Remaining attempts; no code echo | CODE_001 |
| 5th wrong attempt | LOAN-04 | Locked; new code required | CODE_003 |
| Correct code entered by recipient | — | Recipient must not enter own code; UI only offers counterparty action | — |
| Page refresh after send | LOAN-04 | Shows sent/waiting; never reveals code | — |
| Handover confirm vs return confirm confused | LOAN-04 | Server actor/state gate; UI labels by state | CODE_005 |
| Loan cancelled during code challenge | LOAN-04 | Refresh to terminal; code invalidated | CODE_005/REQ_005 |
| SMS failed for code | LOAN-04 | Error + retry per cooldown; support via SMS logs | SMS_001 |
| Two tabs start/confirm | LOAN-04 | Server first-wins; second conflict/state refresh | CODE_* |

## 8. Active Loan, Overdue, Renewal

| Case | Surface | Expected behavior | Code |
|---|---|---|---|
| Due date passes | LOAN-03/04 | Derived overdue badge; no status mutation | — |
| Due today | LOAN-03/04 | Due-today state; return allowed | — |
| Reminder job retries | USR-03 | Idempotent; no duplicate notifications | — |
| Renew before due | LOAN-04 | Allowed | — |
| Renew within ≤3 days after due | LOAN-04 | Allowed per fallback; later blocked | RENEW_002 |
| Second renewal | LOAN-04 | Blocked | RENEW_001 |
| Non-borrower requests renewal | LOAN-04 | Action absent/rejected | RENEW_003 |
| Owner ignores renewal | LOAN-04 | Remains requested; no auto-approve | — |
| Renewal approved | LOAN-04 | Due date +15 days; count=1 | — |
| Renewal rejected | LOAN-04 | Original due date unchanged | — |
| Renewal after return/dispute | LOAN-04 | Action absent | RENEW_002 |

## 9. Cancellation, Disputes, Ratings

| Case | Surface | Expected behavior | Code |
|---|---|---|---|
| Cancel after handover | LOAN-04 | Blocked | REFUND_001 |
| Cancel by non-participant | LOAN-04 | 404 | NOT_FOUND_001 |
| Dispute after 7-day window | LOAN-04/TRUST | Creation blocked | DISP_002 |
| Second open dispute | LOAN-04 | Blocked | DISP_003 |
| Dispute description too short/long | LOAN-04 sheet | Field errors (20–1500) | VALIDATION_001/DISP_005 |
| 6th evidence file | TRUST-03 | Upload blocked | DISP_005 |
| Evidence URL expired | TRUST-03/ADM-09 | Refresh signed URL; no permanent link | — |
| Compensation above cap | ADM-09 | Decision rejected | DISP_004 |
| Payout before decision | ADM-09 | Not offered; API rejects | — |
| Reviewer attempts payout | ADM-09 | Control hidden; API denies | AUTHZ_001 |
| Support attempts decision | ADM-09 | Read-only | AUTHZ_001 |
| Rating before completion | LOAN-04 | Hidden/rejected | RATE_001 |
| Duplicate rating | LOAN-04 | Blocked | RATE_002 |
| Rating after 30 days | LOAN-04 | Blocked | RATE_003 |
| Comment >500 | LOAN-04 dialog | Field error | RATE_004 |
| Hidden rating/comment | TRUST-01 | Not rendered; aggregate per API | — |
| Dispute `closed` status | TRUST-02/03 | Label «بستهشده»; read-only | — |

## 10. Messaging and Notifications

| Case | Surface | Expected behavior | Code |
|---|---|---|---|
| Loan/request terminal | MSG-02 | Read-only history; composer disabled | CONFLICT_001 |
| Send flood | MSG-02 | Rate-limit countdown | LIMIT_001 |
| Socket disconnect | MSG-02 | Reconnect with backoff; fetch missed via REST | — |
| Duplicate WS/REST echo | MSG-02 | Deduplicate by message id | — |
| Hidden message | MSG-02 | Placeholder without body | — |
| Message >2000 chars | MSG-02 | Client limit + server error | VALIDATION_001 |
| Attachment attempt | MSG-02 | Not supported; no upload UI | — |
| Non-participant opens chat | MSG-02 | 404 | NOT_FOUND_001 |
| Report own message | MSG-02 | Allowed? Not specified — hide/disable until defined | TBD |
| Notification target missing (G-06) | USR-03 | Item read-only; no dead link | TBD |
| Mark-all during new arrival | USR-03 | Refresh count; no unread loss | — |
| SMS notification fails | USR-03/ADM-14 | In-app remains; SMS log failed | — |

## 11. Admin and Authorization

| Case | Surface | Expected behavior | Code |
|---|---|---|---|
| Normal user opens admin URL | ADM-* | No admin data; SYS-02 | AUTHZ_001/AUTH_008 |
| Support opens settings/ledgers/audit | ADM-10/11/12/13 | Hidden + 403 | AUTHZ_001 |
| Reviewer opens payouts | ADM-09 | No payout control | AUTHZ_001 |
| Support attempts suspend | ADM-04 | Read-only | AUTHZ_001 |
| Concurrent dispute claim | ADM-09 | Conflict refresh | 409 |
| Force-cancel post-handover | ADM-07 | Refund blocked | REFUND_001 |
| Suspend user with active loans | ADM-04 | Allowed; obligations remain visible to others (C-09) | — |
| Admin login failure | ADM-01 | Audit; no session | AUTH_008 |
| Settings out of range | ADM-10 | Field error; no save | VALIDATION_001 |
| Ledger adjustment empty note | ADM-11/12 | Blocked | VALIDATION_001 |
| Export large period | ADM-11/12 | Progress + safe file; no timeout blank | — |
| Audit export requested | ADM-13 | Not offered until G-05 | — |
| SMS log row | ADM-14 | No code/body displayed | — |
| Admin action double-submit | ADM-* | Single effect; disable pending | — |

## 12. System, Network, and Scale

| Case | Surface | Expected behavior |
|---|---|---|
| 404 private object | SYS-01 | Same as missing; no existence leak; 404 status |
| 403 CSRF | SYS-02/inline | Explain session/request issue; retry action safely |
| Suspended direct URL | SYS-03 | Blocking; cookies cleared; no app data |
| 500 | any | Persian error + `request_id`; retry |
| 502/503 provider | payment/SMS/upload | Provider-agnostic message; retry/support |
| Offline submit | any mutation | No optimistic success; queue only if designed (not) |
| Slow network | any | Skeletons; cancel-safe; no duplicate submit |
| Refresh mid-dialog | LOAN-04 | Reopen from server state; no lost success/failure |
| Two tabs same loan | LOAN-04 | First mutation wins; second sees new state/conflict |
| Back after logout | private | No cached data; server rejects |
| PII in URL attempt | deep links | Disallowed; use ids only |
| `request_id` absent | errors | Still show generic support path (no invented id) |
| Persian digits input | auth/forms | Normalize/accept per spec; never store localized digits |
| Timezone near midnight | dates | Server UTC decides deadlines; UI shows Tehran/Jalali |
| DST | Iran | No DST; use Asia/Tehran consistently |

## 13. State → Page Matrix (Loan)

| Loan state | LOAN-04 shows | Borrower actions | Owner actions |
|---|---|---|---|
| `awaiting_payment` | Deadline, unpaid | Pay (if before), cancel | Cancel |
| `awaiting_handover` | Paid, code not sent/sent | Cancel pre-handover; receive code | Start handover; enter code; cancel |
| `active` | Due date/overdue, codes state | Start return; enter return code; renew; share phone; dispute | Renew decision; share phone; dispute |
| `overdue` (derived) | Overdue days | Return; renew (≤3d); dispute | Renew decision; dispute |
| `completed` | Returned at | Rate (≤30d); dispute (≤7d) | Rate; dispute |
| `cancelled` | Refund status | Read-only | Read-only |
| `expired` | Terminal reason | Read-only | Read-only |

No UI may display an action outside this matrix, even if a button is forced; the API is the
final gate.

## 14. What Pages Must Never Do

- Invent a status, deadline, count, fee, split, cap, or SLA not in settings/docs.
- Show a paid/confirmed/success state from a query parameter or optimistic UI.
- Reveal whether a private resource exists to a non-participant.
- Render plaintext codes/OTP/tokens or full phone in public/app pages.
- Hardcode taxonomies while G-01 is unresolved.
- Simulate deactivation/moderation/payout when the endpoint is missing.
- Auto-retry 401/403/409 in a loop or resubmit a mutation on conflict.
- Log message bodies, codes, phones, or tokens.
