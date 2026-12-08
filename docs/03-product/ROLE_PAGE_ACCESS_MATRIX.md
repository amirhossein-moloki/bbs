# Role / Page Access Matrix

Status: Approved analysis · Date: 2026-12-08 · Authoritative source:
`04-architecture/AUTHORIZATION.md`; page IDs from `PAGE_INVENTORY.md`.

Server-side enforcement is mandatory. This matrix describes what each role may see and do
in the UI; it never replaces API checks. “Read” means read-only. “Own” means the action is
further restricted by ownership/participation. Denials are server-enforced; the UI only
reflects them.

## 1. Roles and Capabilities

| Capability | Guest | User | Support | Reviewer | Admin |
|---|---|---|---|---|---|
| Browse public catalog / profiles / rules | ✅ | ✅ | ✅ | ✅ | ✅ |
| Request a book, pay, custody actions | ❌ | ✅ own | ❌ | ❌ | ❌ |
| List and manage own books | ❌ | ✅ own | ❌ | ❌ | ❌ |
| Chat inside own request/loan | ❌ | ✅ own | ❌ | ❌ | ❌ |
| Rate / dispute own loan | ❌ | ✅ own | ❌ | ❌ | ❌ |
| View any user/loan/book (admin) | ❌ | ❌ | ✅ read | ✅ read | ✅ |
| Suspend / unsuspend user | ❌ | ❌ | ❌ | ❌ | ✅ |
| Hide / unhide book | ❌ | ❌ | ❌ | ❌ | ✅ |
| Hide rating / message | ❌ | ❌ | ✅ | ❌ | ✅ |
| View dispute queue | ❌ | ❌ | ✅ read | ✅ | ✅ |
| Claim / decide dispute | ❌ | ❌ | ❌ | ✅ | ✅ |
| Record compensation payout | ❌ | ❌ | ❌ | ❌ | ✅ |
| Force-cancel loan | ❌ | ❌ | ❌ | ❌ | ✅ |
| Edit settings (fee split, caps) | ❌ | ❌ | ❌ | ❌ | ✅ |
| View fund/platform ledgers | ❌ | ❌ | ❌ | ❌ | ✅ |
| Ledger adjustment / CSV export | ❌ | ❌ | ❌ | ❌ | ✅ |
| View audit log | ❌ | ❌ | ❌ | ❌ | ✅ |
| View SMS logs | ❌ | ❌ | ✅ | ❌ | ✅ |

## 2. Page Access Matrix

Legend: ✅ allowed · R read-only · Own participant/owner only · ❌ denied (403/404; system
state SYS-02). Admin routes require an admin session; a normal user session is denied even
for read-only rows.

### 2.1 Public, auth, system

| Page | Guest | User | Support | Reviewer | Admin |
|---|---|---|---|---|---|
| PUB-01 Home | ✅ | ✅ | ✅ | ✅ | ✅ |
| PUB-02 Books | ✅ | ✅ | ✅ | ✅ | ✅ |
| PUB-03 Book detail | ✅ | ✅ | ✅ | ✅ | ✅ |
| PUB-04 How it works | ✅ | ✅ | ✅ | ✅ | ✅ |
| PUB-05 Terms | ✅ | ✅ | ✅ | ✅ | ✅ |
| PUB-06 Privacy | ✅ | ✅ | ✅ | ✅ | ✅ |
| PUB-07 Lending rules | ✅ | ✅ | ✅ | ✅ | ✅ |
| PUB-08 Fund rules | ✅ | ✅ | ✅ | ✅ | ✅ |
| AUTH-01 Login | ✅ | redirect app | redirect | redirect | redirect admin |
| AUTH-02 Onboarding | ❌ | ✅ incomplete | ❌ | ❌ | ❌ |
| SYS-01 404 | ✅ | ✅ | ✅ | ✅ | ✅ |
| SYS-02 403 | ✅ | ✅ | ✅ | ✅ | ✅ |
| SYS-03 Suspended | ✅ | ✅ suspended only | ❌ | ❌ | ❌ |

### 2.2 User, book, loan, messaging, trust, finance

| Page | Guest | User | Support/Reviewer | Admin |
|---|---|---|---|---|
| USR-01 Dashboard | ❌ | ✅ own | ❌ | ❌ |
| USR-02 Profile | ❌ | ✅ own | ❌ | ❌ |
| USR-03 Notifications | ❌ | ✅ own | ❌ | ❌ |
| BOOK-01 My books | ❌ | ✅ own | ❌ | ❌ |
| BOOK-02 New book | ❌ | ✅ (profile complete) | ❌ | ❌ |
| BOOK-03 Edit book | ❌ | ✅ owner | ❌ | ❌ |
| BOOK-04 Owner book detail | ❌ | ✅ owner | ❌ | ❌ |
| LOAN-01 Requests | ❌ | ✅ own | ❌ | ❌ |
| LOAN-02 Request detail | ❌ | ✅ participant | ❌ | ❌ |
| LOAN-03 Loans | ❌ | ✅ own | ❌ | ❌ |
| LOAN-04 Loan detail | ❌ | ✅ participant | ❌ | ❌ (admin uses ADM-07) |
| MSG-01 Conversations | ❌ | ✅ participant | ❌ | ❌ |
| MSG-02 Chat | ❌ | ✅ participant | ❌ | ❌ |
| TRUST-01 Public profile | ✅ | ✅ | ✅ | ✅ |
| TRUST-02 My disputes | ❌ | ✅ own | ❌ | ❌ |
| TRUST-03 Dispute detail | ❌ | ✅ participant | ❌ | ❌ (admin uses ADM-09) |
| FIN-01 Payment result | ❌ | ✅ borrower | ❌ | ❌ |

Admin roles do not automatically see a user's private loan page: admin operates through
ADM-07, which has broader data but no plaintext codes or full phone unless permitted.

### 2.3 Admin pages

| Page | Support | Reviewer | Admin |
|---|---|---|---|
| ADM-01 Admin login | ✅ | ✅ | ✅ |
| ADM-02 Dashboard | ✅ | ✅ | ✅ |
| ADM-03 Users | R | R | ✅ |
| ADM-04 User detail | R | R | ✅ suspend/unsuspend |
| ADM-05 Books | R | R | ✅ hide/unhide |
| ADM-06 Loans | R | R | ✅ |
| ADM-07 Loan detail | R | R | ✅ force-cancel |
| ADM-08 Dispute queue | R | ✅ claim | ✅ |
| ADM-09 Dispute detail | R | ✅ claim/decide | ✅ claim/decide/payout |
| ADM-10 Settings | ❌ | ❌ | ✅ |
| ADM-11 Fund ledger | ❌ | ❌ | ✅ |
| ADM-12 Platform ledger | ❌ | ❌ | ✅ |
| ADM-13 Audit log | ❌ | ❌ | ✅ |
| ADM-14 SMS logs | R | ❌ | ✅ |

## 3. Action-Level Rules

### 3.1 Ownership and participation

| Action | Allowed actor | Additional condition |
|---|---|---|
| Accept / reject request | Owner of the book | Request `pending`, loan not terminal |
| Cancel request | Borrower | `pending` or accepted-unpaid path documented |
| Start handover code | Owner | Loan `awaiting_handover`; resend rules |
| Confirm handover | Owner (enters borrower's code) | Correct code; transitions to `active` |
| Start return code | Borrower | Loan `active` |
| Confirm return | Borrower (enters owner's code) | Correct code; transitions to `completed` |
| Request renewal | Borrower | `active`, before due or ≤3 days overdue, `renewal_count=0` |
| Approve/reject renewal | Owner | Renewal requested |
| Share/revoke phone | Either participant | After acceptance; per loan |
| Rate counterparty | Participant | `completed`, within 30 days, once |
| Create dispute | Participant | `active`/overdue or ≤7 days after completion; one open |
| Upload evidence | Participant | Dispute `open`/`under_review`; max 5 |
| Report message | Participant | Active conversation access |

### 3.2 Administrative

| Action | Support | Reviewer | Admin | Notes |
|---|---|---|---|---|
| Search users/books/loans | R | R | ✅ | Phone masked in lists |
| View full user phone | masked | masked | ✅ | OQ-12 |
| Suspend user | ❌ | ❌ | ✅ | Reason required; audits; revokes sessions |
| Hide book | ❌ | ❌ | ✅ | Reason required |
| Hide rating/message | ✅ | ❌ | ✅ | Reason required; audits |
| Claim dispute | ❌ | ✅ | ✅ | Moves to `under_review` |
| Decide dispute | ❌ | ✅ | ✅ | `no_action` or `compensate`; cap check |
| Record payout | ❌ | ❌ | ✅ | Creates `compensation_out` fund entry |
| Force-cancel loan | ❌ | ❌ | ✅ | Refund rules still apply |
| Edit settings | ❌ | ❌ | ✅ | Audited before/after; ranges enforced |
| Ledger adjustment | ❌ | ❌ | ✅ | Note required; never deletes entries |
| Audit / SMS logs | ❌ / R | ❌ | ✅ | No PII beyond allowed masking |

## 4. Denied-Access Behavior

| Situation | Server | UI |
|---|---|---|
| No session on protected page | 401 AUTH_007 | One silent refresh, then AUTH-01 with return path |
| Normal user opens admin page | 403 AUTHZ_001 / AUTH_008 | SYS-02 or admin login; no data rendered |
| Support opens settings/ledgers/audit | 403 AUTHZ_001 | Menu item hidden; direct URL → SYS-02 |
| Reviewer opens settings/ledgers | 403 AUTHZ_001 | Hidden; direct URL → SYS-02 |
| Non-participant opens request/loan/chat/dispute | 404 NOT_FOUND_001 (hidden) | SYS-01, never confirms existence |
| Non-owner opens BOOK-03/04 | 403 AUTHZ_001 | SYS-02; public detail remains available |
| Incomplete profile attempts lending | 403/400 PROFILE_001 | Redirect to AUTH-02 with return path |
| Suspended session | 401/403 AUTH_006 | SYS-03; cookies cleared |
| Admin suspension of user | 200 + audit | Sessions revoked; user lands on SYS-03 next request |

## 5. Visibility Rules

- Public pages never expose phone, exact address, payment internals, codes, or admin data.
- `GET /users/:id` exposes display name, city, avatar, join month, aggregates, last 5
  visible ratings only. Bio display is TBD (C-08).
- Phone is visible only through per-loan sharing (LOAN-04) or masked admin views.
- Handover/return codes are never displayed after sending; only the recipient receives the
  SMS, and only the counterparty enters it.
- Support sees masked phone except where a dispute assignment grants access (OQ-12).
- Admin ledger and audit views are admin-only even for read.

## 6. Required Authorization Tests (UI-facing)

| Test | Expected |
|---|---|
| Guest → `/dashboard` | Redirect AUTH-01 with `next=/dashboard` |
| User A → `/loans/<B's loan>` | 404 via API → SYS-01 |
| User → `/admin/users` | 403 → admin login/SYS-02, no data |
| Support → `/admin/settings` | 403 → SYS-02 |
| Reviewer → `/admin/ledgers/fund` | 403 → SYS-02 |
| Support on ADM-09 | Read-only; no claim/decide/payout controls |
| Reviewer on ADM-09 | Claim/decide; no payout control |
| Admin on ADM-09 | Claim/decide/payout |
| Owner on LOAN-04 without active loan | No start-handover/return actions |
| Suspended user request | AUTH_006 → SYS-03 |
