# MVP Page Priorities

Status: Approved analysis · Date: 2026-12-08 · Page IDs: `PAGE_INVENTORY.md`.

Priorities classify **pages for the MVP**, not implementation tasks. Task priorities remain
in `09-development/TASKS.md`. A P1 page may still have P0 dependencies.

## 1. Definitions

| Priority | Meaning | Release rule |
|---|---|---|
| P0 | Required for the MVP journeys to be safe and complete: auth, discovery, listing, request, payment, handover, active loan, return, trust after completion, disputes, admin safety/finance | Must ship before pilot launch |
| P1 | Important for MVP quality/operations but not required for the first end-to-end custody cycle | Ship in the initial MVP window if capacity allows; otherwise immediately after launch |
| P2 | Deferred or undefined product scope | Not planned in the 44 confirmed pages |

## 2. Confirmed Page Priorities

### 2.1 P0 (39 pages)

| Page | Why P0 |
|---|---|
| PUB-01 Home | Sole public entry and supply/demand routing |
| PUB-02 Browse | Core discovery; no request without a catalog |
| PUB-03 Book detail | Request conversion and availability enforcement |
| PUB-05 Terms | Release/legal gate (T-055) |
| PUB-06 Privacy | Release/legal gate; phone-privacy promise |
| PUB-07 Lending rules | Prevents disputes; defines custody/deadlines |
| PUB-08 Fund rules | Owner trust and compensation expectations |
| AUTH-01 Login | Only member entry |
| AUTH-02 Onboarding | Required before lending actions |
| USR-01 Dashboard | Deadline/next-action visibility |
| USR-02 Profile | Identity/avatar; trust display inputs; deactivation P1 inside |
| USR-03 Notifications | Deadlines/decisions are asynchronous; without it users miss payment/handover windows |
| BOOK-01 My books | Listing inventory and blocking rules |
| BOOK-02 New book | Supply creation |
| BOOK-03 Edit book | Correct listing data / pause |
| BOOK-04 Owner book detail | Owner management without public request CTA |
| LOAN-01 Requests | Accept/reject decision queue |
| LOAN-02 Request detail | Context for decisions/notifications/chat |
| LOAN-03 Loans | Active/history and overdue visibility |
| LOAN-04 Loan detail | All custody/money/rating/dispute actions |
| MSG-01 Conversations | Coordination inbox |
| MSG-02 Chat | Pickup/return coordination; reporting |
| TRUST-02 My disputes | Case tracking |
| TRUST-03 Dispute detail | Evidence/decision record |
| FIN-01 Payment result | Safe, verified gateway return |
| ADM-01 Admin login | Separate privileged entry |
| ADM-03 Users | Support lookup |
| ADM-04 User detail | Suspension (safety control) |
| ADM-05 Books | Hide abusive listings |
| ADM-06 Loans | Escalation lookup |
| ADM-07 Loan detail | Investigation + force-cancel |
| ADM-08 Dispute queue | Case intake |
| ADM-09 Dispute detail | Decision + payout |
| ADM-10 Settings | Fee/split/cap control |
| ADM-11 Fund ledger | Fund integrity/audit |
| ADM-12 Platform ledger | Revenue integrity/audit |
| SYS-01 Not found | Safe private-resource handling |
| SYS-02 Forbidden | Authorization UX/no data leak |
| SYS-03 Suspended | Suspension enforcement |

Why P0 despite being “admin”: without ADM-04/05/07/09/10/11/12 the platform cannot suspend
abuse, decide damage cases, or prove fund/platform separation — all launch requirements in
BR/F-19/F-20.

### 2.2 P1 (5 pages)

| Page | Why not P0 | Dependency/trigger |
|---|---|---|
| PUB-04 How it works | Trust/support content; not required for a custody cycle | Can ship anytime; content T-055 |
| TRUST-01 Public profile | Trust aid; the core flow works with owner card on PUB-03 | Needs ratings/active listings data (waves 5–7) |
| ADM-02 Admin dashboard | Operational overview; queues remain reachable without it | `GET /admin/dashboard`; PRD P1 |
| ADM-13 Audit log | Accountability is mandatory (audit rows), but the *view* is not needed to act | Admin audit API; export gap G-05 |
| ADM-14 SMS logs | Support diagnostics; not required for the custody cycle | SMS log API |

### 2.3 P2 (0 pages)

No confirmed page is P2. The evaluated P2 candidates are **not pages**; they were merged or
deferred for lack of product definition:

| Candidate | Outcome | Reason |
|---|---|---|
| About, Contact, FAQ | Deferred/merged | Not in product docs; FAQ is a PUB-04 section; contact blocked on OQ-17 |
| Account deletion | Not a page | Deactivation only (OQ-09); no hard delete |
| Payment history (user), Refund history | Merged | LOAN-04/FIN-01/ledgers already show it |
| Payment management (admin list) | Not defined | No endpoint; loan detail + ledgers suffice |
| Reports/analytics | Deferred | Only `GET /admin/dashboard` counts are specified |
| Admin accounts/roles | Not a UI feature | Fixed roles, CLI bootstrap (T-052) |
| Rating/message moderation queue | Proposed P1 (ADM-P01) | Capability exists; API queue missing (G-03) |

If a stakeholder wants any of these as P2 pages, it requires a product decision and an API
contract first; it must not be added silently.

## 3. Release Sets

### Pilot launch (minimum)

All 39 P0 pages, with:

- Zibal **mock** acceptable for offline/dev; real sandbox for staging; production keys for
  launch (ADR/provider readiness).
- Mock SMS for local; real Melipayamak for staging/launch.
- Admin decision/payout paths exercised in tests.
- Legal pages approved (T-055).

### First post-launch increment (P1)

PUB-04 → TRUST-01 → ADM-02 → ADM-14 → ADM-13, plus ADM-P01 if G-03 is resolved.

Order rationale: PUB-04 is independent content; TRUST-01 amplifies trust as ratings
accumulate; ADM-02/14 improve operations; ADM-13 completes accountability visibility;
ADM-P01 closes the moderation discovery gap.

## 4. Priority Conflicts and Resolutions

| Conflict | Resolution |
|---|---|
| PRD calls basic admin dashboards P1; TASKS T-046 is P0 and bundles dashboard + audit + SMS logs | Page priorities follow PRD (ADM-02/13/14 P1). T-046 stays P0 because audit rows and SMS logs are security/ops requirements; the dashboard can be the last slice of that task |
| PUB-04 is delivered inside T-011 (P0 public pages) but classified P1 here | Task grouping ≠ page priority; PUB-04 may ship with T-011 or later without blocking launch |
| USR-02 is P0 but deactivation/sessions are P1 (T-057) | Page P0 for profile editing; P1 sub-features are gated and blocked on G-02 |
| `TRUST-01` is P1 while `TRUST-02/03` are P0 | Dispute handling is a launch safety requirement; public profile is a trust enhancement layered on existing owner cards |

## 5. Capacity Guidance

- Do not start a P1 page while a P0 page in the same journey is incomplete.
- Do not build P1 admin views before the P0 action endpoints they summarize are tested.
- Do not promote ADM-P01 without first updating `API_SPECIFICATION.md` and
  `DATABASE_SCHEMA.md` for reports/moderation discovery.
- P0 count is intentionally large because BSS launch requires both sides of the marketplace
  and a functioning safety/finance back office; “P0” is not a statement that all pages are
  equally large.
