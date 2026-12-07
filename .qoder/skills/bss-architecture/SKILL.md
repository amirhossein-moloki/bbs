---
name: bss-architecture
description: Architecture and change governance for the BSS modular monolith. Use when planning a feature or task, choosing where code belongs, evaluating a dependency between tasks, proposing a schema/API/library change that needs an ADR, refactoring, reducing tech debt, or reviewing an AI-generated change before merge.
---

# BSS Architecture & Change Governance

## Purpose
Keep the Rust API a clean modular monolith and keep every structural change traceable
to an accepted decision. Prevent architecture drift from agent-generated code.

## Activation Conditions
Activate when starting a task (placement/design), adding routes, tables, dependencies,
or services; when a change touches more than one layer; when refactoring or paying down
debt; when reviewing a diff before it is marked done.

## Required Inputs
- `docs/04-architecture/ARCHITECTURE.md`, `AUTHORIZATION.md`
- `docs/01-project/DECISIONS.md` (ADR set)
- `docs/09-development/TASKS.md` (task + dependencies)

## Execution Guidelines
1. Layer flow is strict: routes → handlers → services → repositories → entities.
   Handlers: parse/validate/auth-check/format only. Services: rules + transactions.
   Repositories: queries only. Never reverse or skip a layer.
2. New endpoint ⇒ exists in `API_SPECIFICATION.md` first; update the doc in the same
   commit. No undocumented route.
3. New table/column/index ⇒ migration + `DATABASE_SCHEMA.md` update + ADR if it changes
   schema shape or invariants.
4. New dependency or library swap ⇒ ADR (alternatives + consequences), then version pin.
5. One task at a time; respect `Depends on` in TASKS.md. Don't start a task whose
   upstream contract is not settled.
6. Keep background jobs in `api/src/jobs/`, in-process broadcast for WS (ADR-026); do
   not introduce Redis/queues/brokers without an ADR.
7. Refactor only when it unblocks the task or fixes correctness; no speculative
   abstraction, no parallel reimplementation of the same rule.
8. Any behavior not in docs ⇒ stop; write to OPEN_QUESTIONS and mark the task
   `blocked_needs_decision`. Never invent product behavior.
9. Before finishing: check AGENTS.md §10 review list; record the work line in
   `PROGRESS.md`; append an ADR to `DECISIONS.md` when a decision was made.

## Expected Outputs
- Design note or plan of task placement (2–6 lines) before coding
- Docs updated in the same commit as the code
- ADR for schema/API/library/security/money/topology changes

## Quality Checklist
- [ ] Change sits in the correct layer; no SQL in handlers, no rules in repos
- [ ] Endpoint/table/dependency present in docs
- [ ] Task dependencies honored; one task in progress
- [ ] No new infra component without an ADR
- [ ] Invariants (AGENTS.md §6) still hold after the change
- [ ] PROGRESS.md updated; ADR added if needed

## BSS-Specific Rules
- Modular monolith, single crate `api/`; single REST version `/api/v1`.
- Money/loan state machine changes require an accepted ADR before code.
- First commit history uses Conventional Commits; keep change sets focused.
- CLAUDE.md defers to AGENTS.md; keep AGENTS.md as the single protocol source.

## References
- `docs/04-architecture/ARCHITECTURE.md`, `AUTHORIZATION.md`, `TECH_STACK.md`
- `docs/01-project/DECISIONS.md`, `OPEN_QUESTIONS.md`
- `docs/09-development/TASKS.md`, `PROGRESS.md`
