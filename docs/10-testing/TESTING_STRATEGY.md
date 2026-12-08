# Testing Strategy

## 1. Goals

- Protect the two critical domains: **loan state machine** and **money ledgers**.
- Prove authorization on every endpoint.
- Verify the full happy path and every documented failure path.
- Keep the suite fast enough to run locally on every commit.

## 2. Test Layers

| Layer | Tool | Scope | Speed |
|---|---|---|---|
| Unit | `cargo test` | pure logic: money split, normalization, state guards, formatters | seconds |
| Integration (API) | `cargo test` + Postgres test DB | routes, auth, authz, transactions, jobs | minutes |
| Provider mocks | in-process `mock` | payment/SMS/storage behavior, failure simulation | fast |
| Component (web) | Vitest + Testing Library | forms, code input, formatters, modals | seconds |
| E2E | Playwright | real browser against docker compose stack (mock providers) | minutes |
| Manual QA | checklist | visual/RTL/mobile, SMS sandbox, legal pages | per release |
| Load smoke | autocannon/k6 | 100 RPS catalog + loan detail read | pre-release |

Unit and integration tests are mandatory per task. E2E covers P0 flows before release.

## 3. Test Data and Isolation

- Each integration test uses a fresh schema or transaction rollback; never shared mutable
  fixtures across tests.
- Factories: `user(phone)`, `book(owner)`, `request(book, borrower)`, `loan(...)` with
  explicit states.
- Time control: inject a clock trait for TTL/expiry tests; never `sleep` for minutes.
- Provider mocks are deterministic; test-only endpoint exposes last OTP/code only in
  `local|test` env guarded by a secret header.

## 4. Critical Test Matrix

| Domain | Cases (see TEST_CASES) |
|---|---|
| Auth | TC-01…TC-07 |
| Profile/privacy | TC-08, TC-09 |
| Books | TC-10…TC-17 |
| Requests | TC-18…TC-24 |
| Payments | TC-25…TC-28 |
| Handover/return | TC-29…TC-33 |
| Renewal | TC-34 |
| Refund | TC-35…TC-37 |
| Jobs | TC-38, TC-39 |
| Ratings | TC-40, TC-41 |
| Disputes | TC-42…TC-46 |
| Notifications/chat | TC-47…TC-50 |
| Admin/security | TC-51…TC-57 |
| E2E | TC-58…TC-60 |

## 5. Invariant Tests (must exist)

- For any sequence of transitions, no illegal loan status is reachable (model-based test).
- Ledger sums: every `contribution_in` has a matching split; every refund has exact
  reversals; no update/delete paths exist for ledger rows.
- Idempotency: duplicate payment callbacks/refund calls produce one effect.
- Concurrency: parallel accepts on two requests for one book → exactly one loan.
- Concurrency: parallel handover confirms → exactly one success.
- Authorization matrix: every admin role × every admin endpoint.
- Rate limits: OTP/code sends hit 429 at configured thresholds.

## 6. Environments

| Env | Providers | DB | Use |
|---|---|---|---|
| local | mock | docker Postgres | dev + integration |
| test | mock | disposable schema | CI |
| staging | Zibal sandbox, SMS test patterns | staging DB | pre-release E2E |
| production | real | production | smoke only |

## 7. CI Gates (when CI exists)

1. `cargo fmt --check`
2. `cargo clippy -- -D warnings`
3. `cargo test`
4. `npm run lint`
5. `npm run typecheck`
6. `npm run test`
7. Build Docker images
8. (Pre-release) Playwright E2E against compose

Any red gate blocks merge.

## 8. Coverage Targets

- Services (loan/payment/ledger/authz): ≥85% line coverage.
- Handlers: covered by integration tests for every endpoint (happy + one error).
- Frontend: critical forms and dialogs covered; no coverage target for layout.
- Coverage is a signal, not a goal; critical paths require explicit tests regardless.

## 8.A Frontend suite as implemented (2026-12-08)

Command: `cd web && npm run test` (Vitest 5, jsdom, `tests/setup.ts`).
Current result: **42 passed / 5 files**.

| File | Covers |
|---|---|
| `tests/domain-lending.test.ts` (12) | request accept → 24 h payment window + atomic reject, borrower max loans, owner self-request, 48 h expiry job, 75/25 split ledger, idempotent payment success, authZ on init, code lock after 5 attempts, role gates, full lifecycle → due date, refund reversal pre-handover, no cancel post-handover |
| `tests/auth.test.ts` (9) | OTP login/session, pending profile, attempts left, AUTH_004 lock, AUTH_006, cooldown AUTH_005, SMS failure, admin roles, AUTH_008 |
| `tests/admin.test.ts` (9) | capability matrix, settings ranges + audit, suspend, force-cancel refund rules, dispute claim/decision, compensation cap, payout duplicate |
| `tests/format.test.ts` (9) | Persian digits, Toman/IRR, Jalali formatting |
| `tests/auth-form.test.tsx` (3) | invalid phone (no API), AUTH_006 redirect, onboarding redirect, paste OTP |

Gate evidence (2026-12-08): `typecheck` clean, `lint` clean, `test` 42/42, `build`
succeeds. Not yet present: Playwright E2E (T-049), automated axe scans; run those when a
real backend exists.

## 9. Non-Functional Testing

- **Accessibility:** axe checks on key screens; manual keyboard pass; contrast tokens.
- **RTL/responsive:** 360, 768, 1280 widths; Persian digits; no overflow.
- **Performance:** catalog P95 <300 ms at 100 RPS (pilot data scale: 10k books, 50k users).
- **Security:** authZ matrix, rate limits, header checks, log grep for PII/codes.
- **Recovery:** restore backup to a clean DB; run ledger reconciliation.

## 10. Bug Severity

| Level | Definition | Action |
|---|---|---|
| S1 | Money loss/duplication, auth bypass, data corruption | hotfix immediately, block release |
| S2 | Broken core flow (pay/handover/return), privacy leak | fix before release |
| S3 | Degraded UX, non-critical feature bug | fix in release or next |
| S4 | Cosmetic/copy | backlog |

## 11. Release Test Routine

1. Run all automated gates.
2. Manual QA checklist (10-testing/QA_CHECKLIST.md).
3. Sandbox E2E: signup → list → request → accept → pay → handover → return → rate.
4. Refund path drill (cancel after payment) with ledger reconciliation.
5. Dispute drill (open, decide, payout record).
6. Backup/restore drill before first production deploy.
7. Verify legal pages, SEO metadata, sitemap.
