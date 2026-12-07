# Progress Log

Newest entries at top. One entry per work session. Keep it factual: task IDs, changes,
commands run, test counts, blockers. Do not mark tasks done here without evidence.

## Status Board

| Milestone | Status | Notes |
|---|---|---|
| Documentation baseline (v0.1.0) | done | 35 docs in `docs/` + 6 root files + 2 placeholder READMEs; awaiting implementation |
| M1 Foundation | not started | |
| M2 Catalog & Requests | not started | |
| M3 Money & Custody | not started | |
| M4 Trust, Admin, Launch | not started | |

## Task Status

| Status | Count |
|---|---|
| done | 0 |
| in_progress | 0 |
| blocked_needs_decision | 0 |
| todo | 57 |

## Session Log

### 2026-12-07 — Documentation baseline
- Created `docs/` structure and all product/architecture/testing/deployment documents.
- Created root `README.md`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.env.example`, `.gitignore`.
- Created `tests/README.md` and `scripts/README.md` placeholders.
- Decisions recorded in `DECISIONS.md` (ADR-001…030); open items in `OPEN_QUESTIONS.md`.
- Next: scaffold repository (T-001) and migrations (T-002).

---

## Template (copy for each session)

```
### YYYY-MM-DD — <short title>
- Tasks: T-0xx (status change)
- Changed: <files/modules>
- Verified: <commands + results, e.g., cargo test: 42 passed>
- Blockers: <none | OQ-xx | decision needed>
- Next: <task IDs>
```
