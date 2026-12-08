# User Journeys

Status: Approved analysis · Date: 2026-12-08 · Page IDs: `PAGE_INVENTORY.md` ·
Step-level operational flows: `USER_FLOWS.md`.

Journeys are goal-oriented; flows are procedure-oriented. Every journey names its pages,
decision branches, failure surfaces, and safe ending. No journey depends on behavior that
is not in PRD/FEATURES/SRS/USER_FLOWS.

## 1. Journey Map

```mermaid
graph LR
  G[Guest] --> D[Discover]
  D --> A[Authenticate]
  A --> P[Complete profile]
  P --> O[Lend a book]
  P --> R[Request a book]
  O --> ACC[Accept request]
  R --> ACC
  ACC --> PAY[Pay participation fee]
  PAY --> H[Handover code]
  H --> ACT[Active loan]
  ACT --> RET[Return code]
  RET --> COMP[Completed]
  COMP --> RATE[Rate]
  ACT --> REN[Renewal]
  ACT --> DISP[Dispute]
  COMP --> DISP
  DISP --> ADM[Admin decision/payout]
  ACT --> CHAT[Chat]
  REN --> ACT
  RATE --> TRUST[Public trust]
```

## 2. J-01 · Guest Discovers and Requests a Book

**Actor:** guest → member borrower. **Goal:** find an available book and submit a request.

| # | Page | Action | Outcome / branch |
|---|---|---|---|
| 1 | PUB-01 | Open site, search or browse | → PUB-02 |
| 2 | PUB-02 | Query/filter by city/category/condition | Results; invalid filter → `BOOK_006`; empty → clear filters |
| 3 | PUB-03 | Open a book | Availability shown |
| 4 | PUB-03 | «درخواست امانت» while guest | → AUTH-01?next=/books/[id] |
| 5 | AUTH-01 | Verify OTP | New user → AUTH-02; existing complete → return to PUB-03 |
| 6 | AUTH-02 | Save name/city | Return to PUB-03; `PROFILE_001` on invalid name |
| 7 | PUB-03 | Request | 201 + conversation → LOAN-02 |
| 8 | LOAN-02 | Review status/chat | Ends at LOAN-02; owner notified |

**Branches/failures:** book became unavailable → REQ_001, refresh availability; own book →
REQ_002 (hidden CTA); max 2 loans → REQ_003; duplicate pending → REQ_004; rate-limited
auth → AUTH_005; SMS down → SMS_001 with retry; suspended → SYS-03.

**Success end:** request pending, expires in 48 h, owner sees LOAN-01.

## 3. J-02 · Login and Onboarding

**Actor:** returning/new user. **Goal:** establish a session and a complete profile.

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | AUTH-01 | Enter normalized phone | Code sent; 60 s resend timer |
| 2 | AUTH-01 | Enter 6-digit code | Session cookies; `AUTH_002/003/004` handled in place |
| 3 | AUTH-02 | Complete/confirm profile | Active member |
| 4 | USR-01 | Land on dashboard | New-user empty state if no activity |

**Branches:** expired code → resend; 5 wrong attempts → AUTH_004, restart; suspended →
AUTH_006 → SYS-03; SMS failure → SMS_001; already logged in → USR-01; session expired later
→ one silent refresh → AUTH-01 with return path.

## 4. J-03 · Owner Lists a Book

**Actor:** member owner. **Goal:** publish one physical copy.

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | USR-01/PUB-01 | «ثبت کتاب» | Guest → AUTH-01; member → BOOK-02 |
| 2 | BOOK-02 | Fill fields, choose category/city | Validation summary on errors |
| 3 | BOOK-02 | Save | Book created; images step (draft semantics TBD) |
| 4 | BOOK-02 | Upload 1–3 images, set cover | `BOOK_002/003`, `UPLOAD_001` handled |
| 5 | BOOK-04 | Review listing | Listing visible in BOOK-01 |
| 6 | PUB-03 | View public page | Appears in PUB-02 when available |

**Branches:** 30 active limit → BOOK_005; reference data missing → G-01 blocks category/city;
invalid value/duration → BOOK_001; removal later blocked while on loan → BOOK_004.

## 5. J-04 · Owner Accepts or Rejects a Request

**Actor:** owner. **Goal:** choose a borrower and start the payment clock.

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | USR-03/LOAN-01 | Notification/request appears | Incoming pending |
| 2 | LOAN-01/02 | Open request | Book/counterparty/expiry context |
| 3 | LOAN-02 | Accept (confirm) | Loan `awaiting_payment`; other requests auto-rejected; → LOAN-04 |
| 3b | LOAN-02 | Reject | `rejected`, no reason captured; ends |
| 4 | LOAN-04 | See amount/deadline | 24 h payment deadline; borrower notified |

**Branches:** request already handled/expired → REQ_005/006, refresh; book conflicted →
BOOK_004; borrower at limit → REQ_003; concurrent accepts → one wins, other gets conflict.

## 6. J-05 · Borrower Pays the Participation Fee

**Actor:** borrower. **Goal:** pay 200,000 IRR and reach handover-ready state.

```mermaid
sequenceDiagram
  participant B as Borrower
  participant UI as LOAN-04
  participant API as BSS API
  participant Z as Zibal
  B->>UI: Pay
  UI->>API: POST /loans/:id/payment
  API-->>UI: redirect_url + payment_id
  UI->>Z: Redirect
  Z-->>API: Callback (trackId)
  API->>API: Verify + ledger split (idempotent)
  API-->>Z: Ack
  Z-->>B: Redirect /payment/result?loan=…
  B->>UI: FIN-01 verifies via GET /loans/:id
  UI-->>B: paid → awaiting_handover / failed → retry
```

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | LOAN-04 | Pay before deadline | External Zibal |
| 2 | FIN-01 | Return | Verifying → paid/failed/expired |
| 3 | LOAN-04 | Continue | `awaiting_handover`; owner notified |

**Branches/failures:** deadline passed → PAY_001; already paid → PAY_002; gateway down →
PAY_003; verification failed → PAY_004; duplicate callback → idempotent, no double ledger;
result URL tampering → ignored, server state shown; processing → wait/reconcile.

## 7. J-06 · Handover (Owner + Borrower)

**Actor:** owner (starts/enters), borrower (receives code). **Goal:** confirm physical
delivery and start the loan.

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | LOAN-04 | Owner: «شروع تحویل» | Code sent to borrower; 10 min TTL |
| 2 | SMS (external) | Borrower receives 6-digit code | Borrower reads it to owner |
| 3 | LOAN-04 | Owner enters code | `active`; `due_date = handover + duration` |
| 4 | LOAN-04 | Both see active state | Owner cannot confirm return |

**Branches/failures:** cooldown → CODE_004; wrong code → CODE_001 with attempts; expired →
CODE_002, resend; 5 wrong → CODE_003; wrong role/state → CODE_005; no code displayed in
UI; owner never sees the code except via borrower.

## 8. J-07 · Active Loan, Reminders, and Overdue

**Actor:** borrower + owner. **Goal:** return on time; handle overdue.

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | LOAN-03/04 | View active loan and due date | Jalali due date; next action |
| 2 | USR-03 | Reminder notifications (D-2, D0, D+3, D+7 per F-13) | Deep link to LOAN-04 if G-06 resolved |
| 3 | LOAN-03/04 | Due date passes | Derived «تأخیر» badge; no status mutation |
| 4 | LOAN-04 | Renew (optional) | See J-10 |

**Branches:** overdue shows days; reminders are idempotent jobs; no penalty is charged
(BR-12); no new endpoint needed.

## 9. J-08 · Return (Borrower + Owner)

**Actor:** borrower (starts/enters), owner (receives code). **Goal:** close the custody
chain.

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | LOAN-04 | Borrower: «شروع بازگشت» | Code sent to owner |
| 2 | SMS | Owner receives code | Reads to borrower |
| 3 | LOAN-04 | Borrower enters code | `completed`, returned_at set |
| 4 | LOAN-04/TRUST-01 | Rating eligibility appears | See J-09 |

**Branches:** code errors CODE_001/002/003/004/005; expired loan state → no action; owner
unavailable → support/admin path (no force-complete by user); money becomes non-refundable
after handover.

## 10. J-09 · Rating and Trust

**Actor:** completed participants. **Goal:** record a fair rating.

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | USR-03/LOAN-04 | Rating window open (≤30 days) | CTA visible |
| 2 | LOAN-04 | Submit 1–5 + ≤500 comment | 201; once per rater |
| 3 | TRUST-01 | Public profile updates | Avg/count + recent 5 visible ratings |

**Branches:** not completed → RATE_001; already rated → RATE_002; window passed → RATE_003;
invalid comment → RATE_004; hidden rating excluded from public view.

## 11. J-10 · Renewal

**Actor:** borrower requests; owner decides. **Goal:** extend once by 15 days.

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | LOAN-04 | Borrower requests renewal | `renewal_status=requested` |
| 2 | USR-03/LOAN-04 | Owner notified | Approve/reject |
| 3 | LOAN-04 | Approve | Due date +15 days; count=1 |

**Branches:** already renewed → RENEW_001; not active/too late → RENEW_002; wrong actor →
RENEW_003; timing before due or ≤3 days after (OQ fallback documented); second request
blocked.

## 12. J-11 · Cancellation and Refund

**Actor:** participant pre-handover. **Goal:** stop the loan safely and recover the fee when
eligible.

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | LOAN-02/04 | Cancel with reason (`no_show|mutual|other`) | `cancelled` |
| 2 | LOAN-04 | Refund status | `processing` if paid and no handover; `none` otherwise |
| 3 | FIN-01/LOAN-04 | See refund outcome | Support path on failure |

**Branches:** after handover → REFUND_001; already refunded → REFUND_002; provider failure →
REFUND_003 with support; duplicate retries idempotent; owner/borrower permissions differ by
state.

## 13. J-12 · Dispute and Admin Decision

**Actor:** participant → reviewer/admin. **Goal:** resolve damage/loss fairly.

```mermaid
sequenceDiagram
  participant U as Participant
  participant L as LOAN-04
  participant D as TRUST-03
  participant R as ADM-09 reviewer
  participant A as ADM-09 admin
  participant F as ADM-11 fund
  U->>L: Create dispute (type/description)
  L-->>D: Open case
  U->>D: Upload evidence (≤5)
  R->>R: Claim case
  R->>A: Decision no_action | compensate ≤ cap
  A->>F: Record payout (compensation_out)
  D-->>U: Final status/decision
```

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | LOAN-04 | Create dispute while active/overdue or ≤7 days after completion | One open case |
| 2 | TRUST-03 | Upload evidence | Signed URLs |
| 3 | ADM-08/09 | Reviewer claims/decides | Final outcome; cap enforced |
| 4 | ADM-09/11 | Admin records payout | Append-only fund entry |
| 5 | TRUST-02/03 | Participant sees outcome | No payout action |

**Branches:** too late → DISP_002; duplicate open → DISP_003; over cap → DISP_004; invalid
evidence → DISP_005; non-participant → 404; support read-only; reviewer cannot pay out.

## 14. J-13 · Chat and Phone Sharing

**Actor:** request/loan participants. **Goal:** coordinate logistics without exposing phone
by default.

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | LOAN-02/MSG-01 | Open conversation | MSG-02 |
| 2 | MSG-02 | Send 1–2000 chars | Real-time + REST fallback |
| 3 | LOAN-04 | Share phone (after acceptance) | Counterparty sees phone; revocable |
| 4 | MSG-02 | Report abuse | Support moderation (ADM-P01 gap) |

**Branches:** terminal loan/request → read-only `CONFLICT_001`; rate limit → LIMIT_001;
socket drop → reconnect + fetch missed; hidden message → no body; no attachments.

## 15. J-14 · Admin Operations (Support/Reviewer/Admin)

**Actor:** admin roles. **Goal:** operate safely within role limits.

| # | Page | Action | Outcome |
|---|---|---|---|
| 1 | ADM-01 | Admin OTP | Role claim; audit |
| 2 | ADM-02 | Review counts | Role-appropriate cards |
| 3 | ADM-03/04 | Find user, view context | Masked phone; suspend (admin) |
| 4 | ADM-05 | Hide abusive book | Public removal; audit |
| 5 | ADM-06/07 | Inspect loan; force-cancel (admin) | Refund rules enforced |
| 6 | ADM-08/09 | Claim/decide dispute; payout (admin) | Final + ledger |
| 7 | ADM-10/11/12 | Settings/ledgers | Audited, append-only |
| 8 | ADM-13/14 | Audit/SMS review | Admin/support scopes |

**Branches:** wrong role → hidden control + SYS-02; non-admin phone login → AUTH_008;
support on finance → 403; concurrent claim → conflict; cap/balance violation → 422;
every mutation requires reason where specified.

## 16. J-15 · Session, Suspension, and Recovery

**Actor:** any member. **Goal:** recover safely from expiry or moderation.

| # | Trigger | Page | Behavior |
|---|---|---|---|
| 1 | Access token expired | any protected | Silent refresh once |
| 2 | Refresh invalid/reuse | any protected | Clear cookies → AUTH-01?next=… |
| 3 | Suspended login/session | AUTH-01 / SYS-03 | AUTH_006; no app data; support/logout |
| 4 | Admin denial | ADM-* | SYS-02; audit admin attempts |
| 5 | Not found/private | object route | SYS-01, no existence leak |
| 6 | Offline/WS drop | MSG-02 | Reconnect/backoff; REST catch-up |

## 17. Failure Coverage Summary

| Area | Journeys with explicit failure paths |
|---|---|
| Auth/OTP | J-01, J-02, J-15 |
| Listing/limits | J-03 |
| Requests/races | J-01, J-04 |
| Payment/refund | J-05, J-11 |
| Custody codes | J-06, J-08 |
| Overdue/renewal | J-07, J-10 |
| Ratings | J-09 |
| Disputes/finance | J-12, J-14 |
| Messaging | J-13 |
| Authorization/session | J-15 |

Every journey ends either in a documented success state, a documented terminal state
(rejected/expired/cancelled), or a recovery screen (SYS-01/02/03, AUTH-01, FIN-01 retry).
No journey relies on a page or endpoint missing from the inventory/API.
