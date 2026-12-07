---
name: bss-backend-axum
description: Rust and Axum backend implementation for BSS. Use when writing or reviewing Rust server code, HTTP handlers, services, repositories, WebSocket endpoints, background jobs, provider adapters, storage access, logging, or backend tests in the api crate.
---

# BSS Backend (Rust + Axum)

## Purpose
Implement the BSS API with the mandated layering, error contract, and operational rules so
handlers stay thin and business rules stay testable.

## Activation Conditions
Activate for any change inside `api/`: new or changed endpoints, services, repositories,
SeaORM entities, middleware, jobs, WebSocket handling, adapters, or backend tests.

## Required Inputs
- Endpoint contract from `docs/06-api/API_SPECIFICATION.md`
- Error codes from `docs/04-architecture/ERROR_HANDLING.md`
- AuthZ row from `docs/04-architecture/AUTHORIZATION.md`
- Task ID and acceptance criteria

## Execution Guidelines
1. Route → handler → service → repository. Handlers parse/authorize/validate and map
   errors; services own rules and transactions; repositories own queries only.
2. Validate input at the boundary; reject unknown fields; no SQL in handlers.
3. Emit the standard JSON error envelope with a stable code and Persian message source.
4. Wrap multi-row state + ledger mutations in one transaction; lock rows first.
5. Make jobs idempotent (`loan_events.event_key`, payment `track_id`), safe to re-run.
6. Call providers through `PaymentProvider` / `SmsProvider` / storage traits; keep `mock`
   working offline.
7. Log with `tracing` in structured form; never log OTPs, code plaintext, phones, or
   tokens; hash IPs.
8. Add `cargo fmt`, `cargo clippy -- -D warnings`, `cargo test` to the gate.

## Expected Outputs
- Layered Rust code matching the crate layout
- Integration tests against real PostgreSQL with mock providers
- Updated API/error docs if contracts changed

## Quality Checklist
- [ ] Handler has no SQL and no business rule
- [ ] Every endpoint has auth + role check + validation + error codes
- [ ] Transactions and locks protect state transitions
- [ ] Jobs and callbacks are idempotent
- [ ] No secrets/PII in logs or responses
- [ ] clippy, fmt, tests clean

## BSS-Specific Rules
- Single API instance in MVP; in-process broadcast for chat, no Redis (ADR-026).
- API prefix `/api/v1`; health at `/healthz` and `/readyz` (no auth, no PII).
- Money is `i64` IRR end-to-end; never floats.
- Time stored UTC; Tehran calendar only for due-date math and display.
- Background jobs live in `api/src/jobs/` and run on a fixed tick, disabled by env.

## References
- `docs/04-architecture/ARCHITECTURE.md`, `INTEGRATIONS.md`, `ERROR_HANDLING.md`
- `docs/06-api/API_SPECIFICATION.md`
- `docs/09-development/CODING_STANDARDS.md`
- `AGENTS.md` §3, §6
