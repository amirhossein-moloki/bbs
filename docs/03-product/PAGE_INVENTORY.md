# Page Inventory

Status: Approved analysis · Date: 2026-12-08 · Source of truth: PRD, FEATURES, SRS,
USER_FLOWS, AUTHORIZATION, API_SPECIFICATION, DATABASE_SCHEMA, PAGES (design).

This inventory defines every page required by the BSS MVP, the page IDs used across all
product documentation, the presentation decision for each interface element, and every
candidate page that was evaluated and not adopted. It does not introduce product behavior.

## 1. Source Review

| Source | Used for | Status |
|---|---|---|
| `01-project/PROJECT_OVERVIEW.md` | scope, model, metrics | present |
| `01-project/DECISIONS.md` (ADR-001…031) | binding decisions | present |
| `01-project/OPEN_QUESTIONS.md` | TBDs (OQ-01…20) | present |
| `01-project/GLOSSARY.md` | terminology | present |
| `02-business/BUSINESS_REQUIREMENTS.md` | objectives, BR-01…15 | present |
| `02-business/USER_PERSONAS.md` | P1…P5 | present |
| `03-product/PRD.md` | MVP scope, US-01…14 | present |
| `03-product/SRS.md` | FR-01…50, NFR | present |
| `03-product/FEATURES.md` | F-01…F-22, rules, errors | present |
| `03-product/USER_FLOWS.md` | 12 operational flows | present |
| `03-product/USE_CASES.md` | UC-01…20 | present |
| `04-architecture/AUTHORIZATION.md` | role capability matrix | present |
| `04-architecture/AUTHENTICATION.md` | session/OTP states | present |
| `04-architecture/ERROR_HANDLING.md` | error codes and client behavior | present |
| `05-database/DATABASE_SCHEMA.md` | entities and invariants | present |
| `06-api/API_SPECIFICATION.md` | endpoints per page | present |
| `07-design/PAGES.md`, `COMPONENTS.md`, `UI_GUIDELINES.md` | presentation, components | present |
| `09-development/TASKS.md` | implementation mapping | present |

All documents referenced by the assignment exist. No missing source documents were found.
As of 2026-12-08, all 44 pages in §3 are implemented under `web/app/` against the sandbox
mock layer; see `FRONTEND_IMPLEMENTATION_STATUS.md` for per-page evidence and limitations.
The earlier placeholder state (`/` only) no longer applies.

Terminology: the assignment says “delivery”; BSS uses **handover** for the same step.
“Delivery” never appears in user-facing copy.

## 2. Roles

One registered account can act as both owner and borrower; “owner” and “borrower” are
per-loan capabilities, not separate accounts.

| Role | Definition | Goals | Can | Cannot |
|---|---|---|---|---|
| Guest | No session | Discover books, understand rules | Browse public pages, read rules, start login | Request, list, chat, see any private data |
| User (member) | `pending_profile` or `active` | Borrow, lend, coordinate | Complete profile; list; request; pay; custody actions; chat; rate; dispute; share phone | Admin pages; other users' private data |
| Owner (capability) | User who owns the book on a loan | Lend safely | Accept/reject, handover confirm, return code recipient, renew decisions, cancel pre-handover | Confirm return; enter own handover code |
| Borrower (capability) | User requesting/holding the book | Access the book | Request, pay, handover code recipient, return start/confirm, renew request | Accept requests; confirm handover |
| Support | `admin_users.role=support` | Resolve cases fast | Read-only users/books/loans/disputes; SMS logs; hide ratings/messages (per matrix) | Suspend, decide disputes, settings, ledgers, audit |
| Dispute reviewer | `role=dispute_reviewer` | Decide disputes | Read ops data; claim/decide disputes | Finance actions, settings, ledgers, audit, suspend |
| Admin | `role=admin` | Operate platform | Everything including settings, ledgers, payouts, suspension, force-cancel, audit | — |

Suspended users (`status=suspended`) cannot log in or mutate; their existing obligations
remain visible to the counterparty and admins (see conflict C-09).

## 3. Page Registry

Every page is a **full route** unless the presentation column says otherwise. Statuses:
`Confirmed` (defined by product docs), `Proposed` (product intent exists, route/API not yet
specified), `TBD` (unresolved).

### 3.1 Public pages

| ID | Page | Route | Auth | Priority | Status |
|---|---|---|---|---|---|
| PUB-01 | Home / landing | `/` | public | P0 | Confirmed |
| PUB-02 | Browse & search | `/books` | public | P0 | Confirmed |
| PUB-03 | Book detail | `/books/[id]` | public | P0 | Confirmed |
| PUB-04 | How it works | `/how-it-works` | public | P1 | Confirmed |
| PUB-05 | Terms | `/terms` | public | P0 | Confirmed |
| PUB-06 | Privacy | `/privacy` | public | P0 | Confirmed |
| PUB-07 | Lending rules | `/lending-rules` | public | P0 | Confirmed |
| PUB-08 | Compensation fund rules | `/fund-rules` | public | P0 | Confirmed |

### 3.2 Authentication pages

| ID | Page | Route | Auth | Priority | Status |
|---|---|---|---|---|---|
| AUTH-01 | Login (phone + OTP) | `/auth` | public | P0 | Confirmed |
| AUTH-02 | Complete profile (onboarding) | `/onboarding` | user, incomplete | P0 | Confirmed |

Mobile entry and OTP verification are **states of AUTH-01**, not routes.

### 3.3 User pages

| ID | Page | Route | Auth | Priority | Status |
|---|---|---|---|---|---|
| USR-01 | Dashboard | `/dashboard` | user | P0 | Confirmed |
| USR-02 | Profile & account settings | `/profile` | user | P0 | Confirmed |
| USR-03 | Notifications | `/notifications` | user | P0 | Confirmed |

Edit profile, avatar, logout, deactivation, and (P1) sessions are sections/dialogs of
USR-02 — not separate routes.

### 3.4 Book pages (owner-facing)

| ID | Page | Route | Auth | Priority | Status |
|---|---|---|---|---|---|
| BOOK-01 | My books | `/my-books` | user | P0 | Confirmed |
| BOOK-02 | New book | `/books/new` | user, profile complete | P0 | Confirmed |
| BOOK-03 | Edit book | `/books/[id]/edit` | owner | P0 | Confirmed |
| BOOK-04 | Owner book detail | `/books/[id]/detail-owner` | owner | P0 | Confirmed |

Book availability (pause/resume) and removal are actions inside BOOK-01/BOOK-04.

### 3.5 Loan pages

| ID | Page | Route | Auth | Priority | Status |
|---|---|---|---|---|---|
| LOAN-01 | Requests (incoming/outgoing) | `/requests` | user | P0 | Confirmed |
| LOAN-02 | Request detail | `/requests/[id]` | participant | P0 | Confirmed |
| LOAN-03 | Loans (active + history) | `/loans` | user | P0 | Confirmed |
| LOAN-04 | Loan detail | `/loans/[id]` | participant | P0 | Confirmed |

Accept/reject, cancel, renewal, handover/return code dialogs, dispute creation, phone
share, and rating submission are interface elements of LOAN-01/02/04 — see §5.

### 3.6 Messaging pages

| ID | Page | Route | Auth | Priority | Status |
|---|---|---|---|---|---|
| MSG-01 | Conversations | `/chats` | participant | P0 | Confirmed |
| MSG-02 | Chat thread | `/chats/[id]` | participant | P0 | Confirmed |

### 3.7 Trust and dispute pages

| ID | Page | Route | Auth | Priority | Status |
|---|---|---|---|---|---|
| TRUST-01 | Public profile | `/users/[id]` | public | P1 | Confirmed |
| TRUST-02 | My disputes | `/disputes` | user | P0 | Confirmed |
| TRUST-03 | Dispute detail | `/disputes/[id]` | participant | P0 | Confirmed |

Rating submission is a dialog on LOAN-04; dispute creation is a sheet/dialog on LOAN-04.
There is no standalone “create rating” or “create dispute” page.

### 3.8 Financial pages

| ID | Page | Route | Auth | Priority | Status |
|---|---|---|---|---|---|
| FIN-01 | Payment result | `/payment/result` | borrower | P0 | Confirmed |

There is no internal payment form: the borrower starts payment from LOAN-04 and completes
it on the Zibal gateway. Payment/refund history for users is shown in LOAN-04; the
platform money views are ADM-11/12.

### 3.9 Administrative pages

| ID | Page | Route | Roles | Priority | Status |
|---|---|---|---|---|---|
| ADM-01 | Admin login | `/admin/login` | public → admin | P0 | Confirmed |
| ADM-02 | Admin dashboard | `/admin` | all admin roles | P1 | Confirmed |
| ADM-03 | Users | `/admin/users` | all | P0 | Confirmed |
| ADM-04 | User detail | `/admin/users/[id]` | all | P0 | Confirmed |
| ADM-05 | Books | `/admin/books` | all | P0 | Confirmed |
| ADM-06 | Loans | `/admin/loans` | all | P0 | Confirmed |
| ADM-07 | Loan detail | `/admin/loans/[id]` | all | P0 | Confirmed |
| ADM-08 | Dispute queue | `/admin/disputes` | support (read), reviewer, admin | P0 | Confirmed |
| ADM-09 | Dispute detail | `/admin/disputes/[id]` | support (read), reviewer, admin | P0 | Confirmed |
| ADM-10 | Settings | `/admin/settings` | admin | P0 | Confirmed |
| ADM-11 | Fund ledger | `/admin/ledgers/fund` | admin | P0 | Confirmed |
| ADM-12 | Platform ledger | `/admin/ledgers/platform` | admin | P0 | Confirmed |
| ADM-13 | Audit log | `/admin/audit-log` | admin | P1 | Confirmed |
| ADM-14 | SMS logs | `/admin/sms-logs` | support, admin | P1 | Confirmed |

### 3.10 System state screens

| ID | Screen | Route / trigger | Priority | Status |
|---|---|---|---|---|
| SYS-01 | Not found | route segment `not-found`; also hidden resources | P0 | Confirmed |
| SYS-02 | Forbidden | 403 state; admin denial audited | P0 | Confirmed |
| SYS-03 | Account suspended | blocking state after `AUTH_006` | P0 | Confirmed |

Session expiry is **not** a page: the client refreshes silently once, then redirects to
AUTH-01 with a toast. “Account restricted” is not a separate state in the schema;
`suspended` and `pending_profile` cover it.

### 3.11 Proposed page (not counted)

| ID | Page | Role | Priority | Status | Blocker |
|---|---|---|---|---|---|
| ADM-P01 | Moderation console (reported messages, rating hide queue) | support, admin | P1 | Proposed | API has hide actions but no list/report-queue endpoint; requires API spec update first (G-03) |

## 4. Page Count

| Priority | Confirmed pages | Proposed | Notes |
|---|---|---|---|
| P0 | 39 | 0 | Launch-blocking or core-flow pages |
| P1 | 5 | 1 | How-it-works, public profile, admin dashboard, audit log, SMS logs |
| P2 | 0 | 0 | Candidates were merged, deferred, or lack product definition (see §5/§6) |
| **Total** | **44** | **1** | 41 user-facing + 3 system screens |

Group counts: Public 8, Auth 2, User 3, Book 4, Loan 4, Messaging 2, Trust 3, Financial 1,
Admin 14, System 3 = 44.

## 5. Presentation Decisions (Page vs Tab vs Modal vs State)

| Interface element | Chosen presentation | Why |
|---|---|---|
| Phone entry / OTP verification | Two states of AUTH-01 | Same transaction; avoids route churn and lost challenge state |
| Profile completion | Full route AUTH-02 | Mandatory gate that must be linkable and resumable |
| Browse filters | Inline bar; drawer `<768` | Persistent query context; mobile space |
| Search results | Same route PUB-02 | One canonical catalog URL |
| Accept / reject request | Confirmation modal on LOAN-01/02 | Consequential but small decision; keeps context |
| Reject reason | Not captured in MVP | API takes no body; product does not define reasons |
| Payment | External Zibal redirect from LOAN-04 | No card data touches BSS; server verify mandatory |
| Payment result | Full route FIN-01 | Must survive gateway redirect, be refreshable, and verify server-side |
| Handover start / confirm | Dialog with CodeInput on LOAN-04 | Security-sensitive, short, must not lose loan context |
| Return start / confirm | Dialog on LOAN-04 | Symmetric to handover |
| Renewal request / approve / reject | Dialogs/inline actions on LOAN-04 and LOAN-01 | Bounded decision on an existing loan |
| Cancel loan/request | Dialog with reason enum | Irreversible state change; refund consequence |
| Phone sharing | Inline toggle on LOAN-04 | Per-loan, reversible setting |
| Rating | Dialog on LOAN-04 | Once-per-loan form; no standalone page |
| Dispute creation | Sheet/dialog from LOAN-04 | Creates case, then continues at TRUST-03 |
| Evidence upload | Inline on TRUST-03 while open/under_review | Case-scoped action |
| Chat reporting | Dialog in MSG-02 | Small moderation action |
| Notification mark-read | Inline / header action | No page needed |
| Book pause/resume/remove | Row actions in BOOK-01 and BOOK-04 | Listing management context |
| Account deactivation | Dialog in USR-02 | Consequence-heavy, rarely used (P1 action) |
| Sessions list | Section in USR-02 (P1) | Account settings context; API gap G-02 |
| Admin suspend/unsuspend | Dialog in ADM-04 | Requires reason and audit |
| Admin hide book/rating/message | Dialog invoking moderation endpoint | Requires reason; audit |
| Admin force-cancel | Dialog in ADM-07 | Refund preview + reason |
| Dispute claim / decision / payout | Sections/forms of ADM-09 | Case context is essential; payout is a second role-gated step |
| Ledger adjustment | Dialog in ADM-11/12 | Append-only correction with note |
| Session expiry | Redirect + toast | No content to show; return to AUTH-01 |
| Loading / empty / error | States of each page | Not routes |
| 404 / 403 / suspended | SYS-01…03 | Global shells |

## 6. Evaluated but Not Adopted

| Candidate | Decision | Reason / where it lives |
|---|---|---|
| Separate Search Results page | Merged into PUB-02 | One catalog route with query state; avoids duplicate SEO URLs |
| About page | Deferred | Not in product docs; brand/story can live in PUB-04 later (marketing site TBD) |
| FAQ page | Merged into PUB-04 | FAQ content belongs to the how-it-works explanation; no separate route in docs |
| Contact page | Deferred | OQ-17 leaves support channel undefined; footer/blocking screens use placeholder contact |
| Compensation/Damage Policy | PUB-08 + PUB-07 | Fund rules and lending rules already cover it |
| Borrowing Rules | PUB-07 | Existing route |
| Registration page | Merged into AUTH-01/AUTH-02 | OTP creates the account; onboarding completes it |
| Account Restricted page | SYS-03 | No distinct schema status |
| Account Deletion page | USR-02 dialog | Deactivation only; anonymization, retention per OQ-09; no hard delete |
| Session Expired page | Redirect state | Silent refresh then AUTH-01 |
| Book Availability page | BOOK-01/04 actions | Pause/resume is listing state, not a page |
| Requests Received/Sent pages | LOAN-01 tabs | Same data surface, two filters |
| Active Loans / Loan History pages | LOAN-03 filters | Same list, different status filters |
| User Payment History | LOAN-04 + FIN-01 | No separate user finance page in docs |
| Refund History (user) | LOAN-04 | Refund status shown on the loan |
| Admin Payment Management list | ADM-07 + ADM-11/12 | No `/admin/payments` endpoint; payments are viewed per loan and in ledgers |
| Admin Fund Management page | ADM-10/11/12 + ADM-09 | Settings define the fund; ledgers show it; payout recorded on the dispute |
| Rating Moderation page | ADM-04 action (gap G-03) | Capability exists; no list endpoint; proposed ADM-P01 handles it |
| Notification Management (admin) | Not adopted | No admin notification feature in docs |
| Reports & Analytics page | ADM-02 | Dashboard counts defined by `GET /admin/dashboard`; deeper analytics not specified |
| Admin Accounts / Roles UI | CLI bootstrap (T-052) | Fixed three roles; admin creation is operational, not a UI feature |
| Admin Notification Center | Not adopted | Not in F-19 |
| Public fund balance page | Not adopted | Fund transparency is PUB-08; balances are admin-only |
| Standalone Chat per request | MSG-02 | One conversation per request, reachable from request/loan context |

## 7. Document Conflicts Found

Product documents are authoritative over design documents. Resolutions below are
documentation alignments, not new business rules.

| ID | Conflict | Resolution |
|---|---|---|
| C-01 | Display name length: design COMPONENTS said 2–50; PRD/FEATURES/SRS/ERROR say 2–40 (`PROFILE_001`) | Use 2–40; corrected design COMPONENTS |
| C-02 | Public ratings: design COMPONENTS said paginated 10; F-15/API expose last 5 visible | Show last 5 (API); older ratings have no endpoint; corrected design doc |
| C-03 | Book detail: F-05/API include 4 similar books; design PAGES omitted them | Add “similar books (up to 4)” to PUB-03; corrected design PAGES |
| C-04 | Reject request: design suggested an optional reason; `POST /requests/:id/reject` has no body | No reason captured in MVP; corrected design docs; reason capture would need API change + ADR |
| C-05 | Dispute compensation: F-16 parenthetical questions whether reviewer may decide; AUTHORIZATION and API let reviewer/admin decide but only admin records payout | Reviewer/admin decide; admin records payout (ADM-09). Documented as resolved by AUTHORIZATION + API |
| C-06 | Chat after completion: F-18 contains an unresolved parenthetical (“read-only after 30 days — simpler: stays readable”); USER_FLOWS says read-only when closed | History readable; sending disabled whenever the loan is terminal (`CONFLICT_001`). Retention of completed chat remains TBD (OQ-15) |
| C-07 | Onboarding gate: SRS/FR-05 gate lending actions; design PAGES redirected all app routes | Incomplete users are routed to AUTH-02 when entering the authenticated app; public browsing stays open; lending APIs return `PROFILE_001`. Corrected design PAGES |
| C-08 | F-02 cites OQ-20 for “bio”, but OQ-20 is about displaying declared book value | Bio edit stays; public display of bio is unspecified (TBD). No page behavior invented |
| C-09 | BR-14 says existing obligations remain visible after suspension; F-01/AUTH deny suspended login and design shows a blocking screen | Suspended user sees SYS-03 and cannot log in; obligations remain visible to counterparty and admins. Wording of BR-14 is ambiguous |
| C-10 | Priorities: PRD lists basic admin dashboard as P1, TASKS bundles it in P0 T-046 | Page priority follows PRD (P1); T-046 remains P0 because it also delivers audit and SMS logs |
| C-11 | Dispute status `closed` exists in schema/F-16 but was missing from the design status table | Added `closed` → «بستهشده» (neutral) to design UI_GUIDELINES |
| C-12 | USR-02 is P0, but deactivation and sessions are P1 (T-057) and lack API endpoints | Page P0 with core profile; deactivation/sessions marked P1 and blocked on G-02 |

## 8. Missing Requirements / API Gaps

| ID | Gap | Impacted pages | Impact / handling |
|---|---|---|---|
| G-01 | No `GET /cities` or `GET /categories` endpoints in API spec (seeded data only) | PUB-02, BOOK-02/03, AUTH-02, ADM filters | Filters/forms cannot load reference data; requires API addition before those pages are buildable |
| G-02 | No deactivation endpoint or sessions-list endpoint (`/me` only) | USR-02 | Deactivation + sessions UI (T-057) cannot ship; mark P1 blocked on API |
| G-03 | Moderation has hide actions but no reported-messages queue nor rating list endpoint | ADM-04, ADM-P01 | Support cannot discover what to moderate; proposed ADM-P01 + API update |
| G-04 | No public aggregate stats endpoint | PUB-01 | Landing must omit live counters (no fabricated numbers) |
| G-05 | SRS FR-50 promises CSV export for audit log, but API defines export only for ledgers | ADM-13 | Audit export omitted until endpoint exists |
| G-06 | Notification `data` JSON keys and deep-link targets are unspecified | USR-03 | Page can open items only after key contract is defined (TBD) |
| G-07 | `GET /admin/users/:id` does not explicitly include ratings list | ADM-04/ADM-P01 | Rating moderation discovery blocked (part of G-03) |
| G-08 | Public profile indexability not decided in product docs | TRUST-01 | Design says indexable; product docs silent → TBD, no SEO claim in AC |
| G-09 | Support contact for SYS-03/footer undefined (OQ-17) | SYS-03, PUB footer | Use placeholder until ops provides channel |

## 9. Accounting Notes

- “Delivery” in the assignment = **handover** in BSS (Glossary).
- “Book Owner / Book Borrower” are not separate accounts; page access is ownership- and
  participation-scoped.
- No page exists outside `06-api/API_SPECIFICATION.md` requirements; where a page needs an
  endpoint that is missing, it is listed as a gap instead of inventing the endpoint.
- Financial visibility: users see only their loan's payment/refund state; fund/platform
  balances, ledgers, payouts, and adjustments are admin-only.
