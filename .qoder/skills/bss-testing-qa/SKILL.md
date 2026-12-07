---
name: bss-testing-qa
description: Test strategy, acceptance criteria, and QA for BSS. Use when planning, writing, or running unit, integration, API, E2E, security, or performance tests; mapping AC/TC IDs; verifying loan/money failure paths; or accepting a task as done.
---

# BSS Testing & QA

## Purpose
Prove correctness on the critical paths: loan state machine, money ledgers, auth,
authorization, codes/OTP, refunds, and concurrency. Compilation is not acceptance.

## Activation Conditions
Activate when a task adds/changes behavior, before marking anything done, when writing
tests, when a bug is reported, or when running the release gate.

## Required Inputs
- Task ID and its acceptance criteria in `docs/10-testing/ACCEPTANCE_CRITERIA.md`
- Related test cases in `TEST_CASES.md` (TC-01…TC-60)
- Failure/edge scenarios from `FEATURES.md` and `USER_FLOWS.md`

## Execution Guidelines
1. Map every change to at least one AC; write or extend the matching TC.
2. Layer tests: Rust unit (rules), API integration (real Postgres + mock providers),
   frontend unit (Vitest), E2E (Playwright) for golden paths.
3. Always cover failure branches: expiry, wrong code, attempts exceeded, refund denial,
   duplicate callback, race on accept, unauthorized access, cross-user access.
4. Test data is created per test through APIs/factories; never depend on order.
5. Mock providers only; tests must run offline, no real Zibal/Melipayamak calls.
6. Time-based behavior: inject/advance a clock or manipulate DB timestamps, do not sleep.
7. Run the full gate: fmt, clippy `-D warnings`, cargo test, lint, typecheck, vitest,
   E2E where relevant.
8. Record evidence in `PROGRESS.md`: commands and pass counts.

## Expected Outputs
- Tests covering happy, failure, and race paths
- AC/TC references in test names or comments
- Gate results recorded with counts

## Quality Checklist
- [ ] State machine transitions tested both allowed and forbidden
- [ ] Ledger split/reversal sums asserted exactly
- [ ] AuthZ matrix tested per role and per resource owner
- [ ] Rate-limit and CSRF failures tested
- [ ] Job idempotency tested by double-run
- [ ] No flaky time/order dependence

## BSS-Specific Rules
- Coverage targets: loan state machine, money ledger, auth, authorization are mandatory.
- Critical invariants are tested at DB level too (constraints, unique indexes).
- E2E specs live in `tests/e2e`; see `tests/README.md`.
- Persian UI checks: RTL, Jalali dates, Persian digits in smoke tests.

## References
- `docs/10-testing/TESTING_STRATEGY.md`, `ACCEPTANCE_CRITERIA.md`, `TEST_CASES.md`,
  `QA_CHECKLIST.md`
- `docs/09-development/TASKS.md`
