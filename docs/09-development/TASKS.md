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
