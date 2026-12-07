# Implementation Plan (4 Weeks)

Target: working MVP on an Iranian VPS, sandbox-capable, with tests and docs.
One developer + AI agents; parallelizable tasks marked in TASKS.md.

## 1. Milestones

| Milestone | Week | Exit criteria |
|---|---|---|
| M1 Foundation | 1 | Auth works end-to-end; DB schema migrated; shell/design system; admin login; storage |
| M2 Catalog & Requests | 2 | Books CRUD/search; requests/accept; chat; notifications |
| M3 Money & Custody | 3 | Payment sandbox; handover/return codes; refunds; jobs; cancel/renew |
| M4 Trust, Admin, Launch | 4 | Ratings; disputes; admin panel; ledgers; security hardening; staging deploy |

## 2. Week-by-Week

### Week 1 — Foundation
- Scaffold `api/` (Axum, SeaORM, config, tracing, AppError) and `web/` (Next, Tailwind,
  Vazirmatn, tokens, RTL).
- Migrations for all tables + seeds; SeaORM entities.
- OTP auth (mock SMS), JWT cookies, refresh rotation, logout, CSRF + rate limit middleware.
- Profile/onboarding; admin auth + role middleware; audit base.
- Storage adapter + avatar upload; request_id/logging.
- Public shell: landing, how-it-works, legal placeholders, 404/403.
- **Demo:** new user signs up, completes profile, sees dashboard; admin logs in with limited role.

### Week 2 — Catalog, Requests, Chat
- Books: create/edit/pause/remove, images, search normalization + trigram filters.
- Public browse/search and book detail (SSR/SEO); my books; book form.
- Requests: create/cancel, accept/reject with atomic expiry; requests UI.
- Notifications API/UI; chat conversations at request time, WS + REST fallback; report.
- Public profile with stats.
- **Demo:** owner lists book with photos; borrower finds it, requests; owner accepts; chat works.

### Week 3 — Money and Custody
- Settings service; payment provider trait + mock + Zibal adapter; init/verify/callback;
  ledger writes; idempotency; reconciliation.
- Loan state machine + events; handover/return code services; loan detail API/UI with
  stepper and dialogs.
- Refunds + reversal; jobs (expiry, reminders, reconcile, refund retry); SMS provider + logs.
- Cancel and renewal flows; phone sharing.
- **Demo:** accept → pay (sandbox) → handover code → active → return code → completed;
  cancel after payment → refund → ledger reversal.

### Week 4 — Trust, Admin, Hardening, Launch
- Ratings; disputes API + private evidence + signed URLs; user dispute UI.
- Admin: users/books/loans, suspend/force-cancel, dispute queue/decision, settings,
  ledgers + CSV + adjustment + payout record, dashboard, audit, SMS logs.
- Security: headers/CSP, cookie flags, startup guards, rate limits, log audit.
- E2E (mock providers) happy + failure paths; load smoke; index review.
- Deployment: Dockerfiles, nginx, compose, TLS, backups, monitoring.
- Seed Tehran/categories/admin; legal pages; release checklist; CHANGELOG; doc sync.
- **Demo:** full admin walkthrough; staging deploy; pre-launch checklist green.

## 3. Dependency Graph (high level)

```
T-001 → T-002 → T-003 → (auth) T-005 → T-006 → T-007
T-003 → T-008 (admin auth) → T-042…T-046
T-002 → T-013 → T-014 → T-015/16
T-007 → T-017 → T-018 → T-019
T-017 → T-020, T-021 → T-022
T-024 → T-025 → T-026 → T-033
T-028 → T-029 → T-030 → T-031 → T-032
T-034 requires T-026/T-029/T-030/T-033
T-039/T-040 after T-031; T-041 after T-040
T-049 after T-032/T-036; T-051 after all backend P0
```

## 4. Risks and Buffers

| Risk | Mitigation |
|---|---|
| Zibal sandbox/refund behavior unknown | Adapter + mock; verify early in week 3; OQ-07 fallback manual |
| Melipayamak pattern approval delay | Mock provider; request patterns in week 1 |
| Rust + SeaORM learning/toolchain friction | Scaffold early; keep queries simple; use sea-orm-cli |
| Scope creep | No additions without removing scope; ADR gate |
| 4-week estimate | Cut P1 items (renewal, CSV, dashboard polish) first; P0 remains |

## 5. Environments

- Local: Docker compose (db, minio) + `cargo run` + `npm run dev`; mock providers.
- Staging: same compose on VPS subdomain; sandbox Zibal; real SMS patterns in test mode.
- Production: after staging sign-off + legal pages + backups.

## 6. Quality Gates (each milestone)

- `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test` green.
- `npm run lint`, `npm run typecheck`, `npm run test` green.
- AuthZ matrix tests for new endpoints.
- No plaintext codes/phones in logs (sample grep).
- Docs updated (FEATURES/API/SCHEMA/PAGES) for completed tasks.

## 7. Launch Readiness (before production)

- All P0 tasks done; P1 either done or explicitly deferred in DECISIONS/OPEN_QUESTIONS.
- E2E green on staging with sandbox; one real low-value transaction if legal allows.
- Backups configured and restore drilled.
- Legal pages + fund review complete; support contact published.
- Monitoring alerts tested (simulate DB down → alert).
- Rollback plan: previous image tags + DB migration policy (forward-only; restore from dump).

## 8. Post-MVP Backlog (not scheduled)

Paid lending exploration; neighborhood/map filtering; PWA push; multi-city; automated fund
payouts; recommendation; email channel; publisher partnerships; referral program.
