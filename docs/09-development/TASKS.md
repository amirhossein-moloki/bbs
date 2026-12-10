# Tasks

Execution backlog. Status: `todo` | `in_progress` | `blocked_needs_decision` | `done`.
Pick tasks in ID order within a week unless dependencies allow parallelism.
Every task inherits Definition of Done (AGENTS.md §5).

## Week 1 — Foundation

| ID | Task | P | Deps | Deliverable | AC |
|---|---|---|---|---|---|
| T-001 | Scaffold repo: api crate, web app, docker-compose, .env wiring, CI skeleton | P0 | — | `docker compose up` runs empty stack | — |
| T-002 | All migrations + seeds (cities, categories, settings) | P0 | T-001 | Schema per DATABASE_SCHEMA | — |
| T-003 | Config loading/validation, tracing, startup guards | P0 | T-001 | Boot fails fast on bad env | — |
| T-004 | AppError + error envelope + request_id + access logging | P0 | T-003 | Errors match ERROR_HANDLING | — |
| T-005 | OTP auth request/verify, sessions, mock SMS | P0 | T-002, T-003 | Login works; hashed codes | AC-01, AC-02 |
| T-006 | Refresh rotation/reuse detection, logout, CSRF, rate limits | P0 | T-005 | Secure cookies; 401→refresh | AC-03 |
| T-007 | Profile API, avatar, onboarding gate, deactivation rules | P0 | T-005, T-009 | Profile complete gate | AC-04 |
| T-008 | Admin OTP auth, role middleware, audit base | P0 | T-005 | Admin login/roles | AC-27 |
| T-009 | Storage adapter (MinIO/mock), image validation, uploads | P0 | T-003 | Uploads validated | — |
| T-010 | Web shell: tokens, Vazirmatn, RTL, layouts, Money/Jalali | P0 | T-001 | Consistent design system | — |
| T-011 | Public pages: landing, how-it-works, legal placeholders, 404/403, SEO | P0 | T-010 | Public site renders | — |
| T-012 | Auth + onboarding UI | P0 | T-006, T-010 | Signup flow usable | AC-01 |

## Week 2 — Catalog, Requests, Chat

| ID | Task | P | Deps | Deliverable | AC |
|---|---|---|---|---|---|
| T-013 | Books CRUD, images, pause/remove, limits | P0 | T-007, T-009 | Listing API | AC-05, AC-06 |
| T-014 | Search normalization, trigram indexes, filters, pagination | P0 | T-013 | Search API | AC-07 |
| T-015 | Book form + my books + owner detail UI | P0 | T-013, T-010 | Listing UI | AC-05, AC-06 |
| T-016 | Browse/search UI + filters + empty states | P0 | T-014, T-010 | Catalog UI | AC-07 |
| T-017 | Request create/cancel API + notification base | P0 | T-013 | Request API | AC-09 |
| T-018 | Accept/reject atomic; loan creation; other requests closed | P0 | T-017 | Accept API | AC-10 |
| T-019 | Requests UI (incoming/outgoing) | P0 | T-018, T-015 | Requests screens | AC-09, AC-10 |
| T-020 | Notifications API + UI + unread badge | P0 | T-017 | Notification center | AC-24 |
| T-021 | Conversations at request; messages API; WS broadcast | P0 | T-017 | Chat backend | AC-25 |
| T-022 | Chat UI + polling fallback + report | P0 | T-021 | Chat usable | AC-25, AC-26 |
| T-023 | Public profile + stats aggregation | P1 | T-013 | Trust card | AC-04 |

## Week 3 — Money and Custody

| ID | Task | P | Deps | Deliverable | AC |
|---|---|---|---|---|---|
| T-024 | Settings service + admin read + ranges | P0 | T-002 | Settings API | AC-29 |
| T-025 | Payment provider trait, mock, Zibal adapter | P0 | T-024 | Provider layer | — |
| T-026 | Payment init, verify callback, idempotency, ledger writes | P0 | T-025, T-018 | Paid loan flow | AC-11, AC-12 |
| T-027 | Payment UI + fee notice + result page | P0 | T-026, T-010 | Pay flow UI | AC-11 |
| T-028 | Loan state machine + events + guards | P0 | T-018 | Central transition module | AC-14 |
| T-029 | Handover code service (HMAC, limits, SMS to borrower) | P0 | T-028 | Handover backend | AC-13 |
| T-030 | Return code service (SMS to owner) | P0 | T-029 | Return backend | AC-16 |
| T-031 | Loan detail API: timeline, actions, phone share state | P0 | T-028 | Loan API | AC-15 |
| T-032 | Loan detail UI: stepper, timeline, code dialogs | P0 | T-031, T-027 | Loan screen | AC-13, AC-15, AC-16 |
| T-033 | Refund service, reversals, retry/manual queue | P0 | T-026 | Refund backend | AC-20 |
| T-034 | Jobs: expiry, reminders, reconcile, refund retry | P0 | T-026, T-029, T-030, T-033 | Automation | AC-18, AC-19 |
| T-035 | Melipayamak provider + patterns + sms_logs | P0 | T-005 | Real SMS | AC-24 |
| T-036 | Cancel flow UI + refund status | P0 | T-032, T-033 | Cancel UX | AC-20 |
| T-037 | Renewal API + UI | P1 | T-032 | Renewal | AC-17 |
| T-038 | Phone share API + UI | P0 | T-031, T-032 | Consent sharing | AC-31 |

## Week 4 — Trust, Admin, Launch

| ID | Task | P | Deps | Deliverable | AC |
|---|---|---|---|---|---|
| T-039 | Ratings API + UI + profile display | P0 | T-031, T-023 | Ratings | AC-21 |
| T-040 | Disputes API + evidence upload + signed URLs | P0 | T-031 | Disputes backend | AC-22 |
| T-041 | User dispute UI | P0 | T-040 | Dispute screens | AC-22 |
| T-042 | Admin users/books/loans + suspend + force-cancel | P0 | T-008, T-028 | Ops tools | AC-27, AC-28 |
| T-043 | Admin dispute queue + claim + decision + payout record | P0 | T-040, T-008 | Dispute ops | AC-23 |
| T-044 | Admin settings UI + validation + audit | P0 | T-024, T-008 | Settings UI | AC-29 |
| T-045 | Admin ledgers + CSV + adjustments | P0 | T-026, T-040 | Finance views | AC-30 |
| T-046 | Admin dashboard + audit log + SMS logs | P0 | T-042…T-045 | Ops overview | AC-32 |
| T-047 | Security headers/CSP, cookie flags, prod startup guards | P0 | T-006 | Hardened app | — |
| T-048 | Rate limits + abuse tests across endpoints | P0 | T-006 | Limits verified | — |
| T-049 | E2E suite (mock providers) happy + failure paths | P0 | T-036, T-041 | Playwright suite | AC-01…AC-32 |
| T-050 | Load smoke + index review | P1 | T-016, T-031 | Perf report | — |
| T-051 | Dockerfiles, prod compose, nginx, TLS, backups | P0 | T-001 | Deployable stack | — |
| T-052 | Seed pilot content; admin bootstrap CLI; category/city | P0 | T-002 | Ready data | — |
| T-053 | Health endpoints, uptime check, log/alert config | P0 | T-003 | Observability | — |
| T-054 | Docs sync + release checklist + CHANGELOG | P0 | all | Consistent docs | — |
| T-055 | Legal pages content + fund wording review | P0 | T-011 | Public legal | — |
| T-056 | Staging dry run + bugfix buffer | P0 | T-047…T-053 | Staging sign-off | — |
| T-057 | Account deactivation + sessions list (P1) | P1 | T-007 | Privacy controls | AC-04 |

## Parallelization Notes

- T-010/T-011/T-015/T-016 (frontend) can run parallel to backend tasks once T-010 exists.
- T-035 (real SMS) can be swapped with mock anytime; does not block T-029/T-030.
- T-042…T-046 (admin) can proceed in parallel across screens once T-008 and APIs exist.
- Do not start T-049 before the loan flow is stable (T-032).

## Task Status Legend

Update status in `PROGRESS.md` (newest first), not here, to keep this file stable.

## Page Implementation Backlog (2026-12-08)

Derived from `03-product/PAGE_INVENTORY.md`, `PAGE_SPECIFICATIONS.md`,
`PAGE_DEPENDENCIES.md`, and `MVP_PAGE_PRIORITIES.md`. Existing tasks are preserved; the
table below maps every confirmed page to the task that delivers it. Where no task covered a
page, a new task was added (T-058…T-061). Status remains in `PROGRESS.md`; no existing task
is marked done here.

### Page → Task Map

| Page | Delivering task(s) | Notes |
|---|---|---|
| PUB-01 | T-011 | Landing/SEO |
| PUB-02 | T-016 | Browse/search UI |
| PUB-03 | T-016, T-017 | Detail + request entry |
| PUB-04 | T-011, T-055 | How-it-works (P1 page) |
| PUB-05 | T-055 | Terms content |
| PUB-06 | T-055 | Privacy content |
| PUB-07 | T-055 | Lending rules |
| PUB-08 | T-055 | Fund rules |
| AUTH-01 | T-012 | Login states |
| AUTH-02 | T-012, T-007 | Onboarding UI + gate |
| USR-01 | T-061 | Dashboard composition |
| USR-02 | T-007, T-012 | Profile; deactivation/sessions in T-057 (P1, blocked G-02) |
| USR-03 | T-020 | Notifications center |
| BOOK-01 | T-015 | My books |
| BOOK-02 | T-015 | New book |
| BOOK-03 | T-015 | Edit book |
| BOOK-04 | T-015 | Owner detail |
| LOAN-01 | T-019 | Requests list |
| LOAN-02 | T-019 | Request detail |
| LOAN-03 | T-061 | Loans list (new) |
| LOAN-04 | T-032 (+T-036/037/038) | Loan detail + actions |
| MSG-01 | T-022 | Conversations |
| MSG-02 | T-022 | Chat thread |
| TRUST-01 | T-023 | Public profile |
| TRUST-02 | T-041 | My disputes |
| TRUST-03 | T-041 | Dispute detail |
| FIN-01 | T-027 | Payment result |
| ADM-01 | T-008 | Admin login |
| ADM-02 | T-046 | Dashboard (P1 page) |
| ADM-03 | T-042 | Users list |
| ADM-04 | T-042 | User detail/suspend |
| ADM-05 | T-042 | Books moderation |
| ADM-06 | T-042 | Loans list |
| ADM-07 | T-042 | Loan detail/force-cancel |
| ADM-08 | T-043 | Dispute queue |
| ADM-09 | T-043 | Dispute decision/payout |
| ADM-10 | T-044 | Settings |
| ADM-11 | T-045 | Fund ledger |
| ADM-12 | T-045 | Platform ledger |
| ADM-13 | T-046 | Audit log |
| ADM-14 | T-046 | SMS logs |
| SYS-01 | T-011, T-059 | 404 shell |
| SYS-02 | T-011, T-059 | 403 shell |
| SYS-03 | T-059 | Suspended state (with T-042) |
| ADM-P01 (proposed) | T-060 | Blocked on API/schema update |

### New Tasks

| ID | Task | P | Deps | Deliverable | AC |
|---|---|---|---|---|---|
| T-058 | Reference-data endpoints (`GET /cities`, `GET /categories`) + option loading in filters/forms; update API_SPECIFICATION first | P0 | T-014, T-052 | Filters and book/profile forms can load seeded taxonomy (G-01) | PUB-02/BOOK-02/03/AUTH-02 option tests |
| T-059 | Global page states: SYS-01/02/03, route guards (auth/onboarding/admin), session-expiry redirect, suspended shell | P0 | T-010, T-012, T-007, T-047 | Consistent denied/expired/suspended surfaces | Guard matrix per ROLE_PAGE_ACCESS_MATRIX §6 |
| T-060 | Admin moderation console (ADM-P01): reported-message queue + rating visibility/hide; update API_SPECIFICATION + moderation report model first | P1 | T-042, T-022, T-039; contract update | Support can discover and hide reported content (G-03) | Moderation E2E + audit |
| T-061 | Loans list (LOAN-03) + dashboard composition (USR-01) | P0 | T-031, T-032, T-019, T-020 | Active/history list with overdue + next action; role-aware dashboard | AC-15; widget isolation; empty states |

### Catalog review & merge (ADR-036, design in `04-architecture/CATALOG_REVIEW.md`)

| ID | Task | P | Deps | Deliverable | AC |
|---|---|---|---|---|---|
| T-062 | Catalog merge foundation: migration 000011 (redirect columns, trgm/GIN + FK indexes, `catalog_duplicate_candidates`), entity updates, `find_or_create_named` redirect, suggestion filters, DATABASE_SCHEMA update | P1 | T-013 | Soft-merge redirects live; suggestions hide merged rows | Redirect + pair-uniqueness integration tests |
| T-063 | Dedup detection job (`jobs/catalog_dedupe.rs`) + env threshold + admin trigger later wired | P1 | T-062 | Idempotent candidate generation per entity type | Run-twice test; cap enforced |
| T-064 | Admin catalog API: queue list/detail, merge/dismiss, entity search, manual merge; `ManageCatalog` capability; audit entries; ERROR_HANDLING codes | P1 | T-062 | Review queue API | RBAC matrix + audit + merge cascade tests |
| T-065 | Member report API (`POST /references/reports`) + book-detail reference ids + report dialog UI; update API_SPECIFICATION/PAGES first | P2 | T-062, T-015 | Members can flag duplicates from a book page | Report idempotency + rate limit |
| T-066 | Admin catalog review page (`/admin/catalog`) with merge dialog; PAGES/COMPONENTS docs first | P1 | T-064, T-010 | Support/admin can clear the queue | E2E merge + dismiss; design-system review |

### Notes

- T-058…T-061 are gap-fill tasks; T-062…T-066 implement ADR-036 (catalog review queue).
- T-058, T-060, T-065 and T-066 require an API/design contract update before code.
- Page priorities (P0/P1) are in `MVP_PAGE_PRIORITIES.md` and are not the same as task
  priority; e.g., ADM-02/13/14 are P1 pages inside P0 task T-046.
- No page in the confirmed 44-page set is left without a delivering task; the catalog
  review page is a new admin surface introduced by ADR-036 (PAGES update in T-066).
