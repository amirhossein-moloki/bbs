---
name: bss-database-seaorm
description: PostgreSQL schema, migrations, and SeaORM entities for BSS. Use when creating or changing migrations, tables, constraints, indexes, queries, row locking, settings JSONB, seed data, or when debugging database-level invariants and performance in the BSS project.
---

# BSS Database (PostgreSQL + SeaORM)

## Purpose
Keep the database the single source of truth for invariants: one non-terminal loan per
book, append-only ledgers, unique pending requests, immutable events, and money sums.

## Activation Conditions
Activate for migrations, entity models, repository queries, index design, seed data,
constraint errors, lock contention, or any data-model question.

## Required Inputs
- The relevant DDL in `docs/05-database/DATABASE_SCHEMA.md`
- Migration ordering context (ledger → disputes FK dependency)
- Query patterns and expected cardinality for the feature

## Execution Guidelines
1. Migrate forward only; never edit an applied migration. Name files with timestamps.
2. Copy DDL semantics exactly: CHECKs, FKs, partial unique indexes, defaults.
3. Use `TIMESTAMPTZ` in UTC; derive Tehran dates only for due-date math.
4. For state transitions, `SELECT ... FOR UPDATE` the loan/request row first.
5. Ledgers: `INSERT` only. Correct mistakes with an opposite signed entry + note.
6. Search uses `pg_trgm`; add trigram indexes when adding searchable text.
7. Seeds are idempotent (`ON CONFLICT DO NOTHING`); settings stored as JSONB numbers.
8. Generate entities with sea-orm-cli, then review naming and nullability by hand.

## Non-Negotiable Schema Rules
- Partial unique index: one non-terminal loan per book
  (`status IN ('awaiting_payment','awaiting_handover','active')`).
- Partial unique index: one `pending` request per (book, borrower).
- One active payment per loan while `pending`/`paid`; idempotent by provider `track_id`.
- `loans.status` includes `expired`; `loan_events.event_key` unique per loan for jobs.
- `fund_ledger` / `platform_ledger` have no UPDATE/DELETE path in code.
- `amount_irr` and ledger amounts are `BIGINT`; no floats anywhere.
- Shared split: `fund_share_irr + platform_share_irr = amount_irr`.
- `handover_confirmed_at` gates refundability.

## Expected Outputs
- Migration + entity changes + repository queries
- Tests that prove constraints and race behavior
- Documented rollback/backup note for destructive changes

## Quality Checklist
- [ ] DDL matches DATABASE_SCHEMA or schema doc updated in the same change
- [ ] Partial indexes predicated correctly
- [ ] No code path updates/deletes ledger rows
- [ ] Migrations apply from empty DB and from previous revision
- [ ] Query plans acceptable for pilot scale (EXPLAIN on new queries)

## BSS-Specific Rules
- `disputes` is created after `fund_ledger`; add the FK in the dispute migration order.
- Retention: financial rows are never purged; profile data anonymized on deletion.
- Keep column names snake_case; entity fields map explicitly, no ambiguous renames.

## References
- `docs/05-database/DATABASE_SCHEMA.md`
- `docs/04-architecture/ARCHITECTURE.md` (concurrency, constraints)
- `docs/09-development/CODING_STANDARDS.md` (migrations section)
