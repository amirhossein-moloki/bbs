# AGENTS.md — Operating Instructions for AI Coding Agents

This file is the single source of truth for **how** to build BSS. Product behavior is
defined in `docs/`. If this file and a product document disagree, stop and raise the
conflict in `PROGRESS.md` and `DECISIONS.md` before coding.

## 1. Read Before You Code

Read in this order, every new session:

| # | File | Why |
|---|---|---|
| 1 | `docs/01-project/PROJECT_OVERVIEW.md` | What we are building |
| 2 | `docs/01-project/DECISIONS.md` | Binding decisions (ADR-001…) |
| 3 | `docs/01-project/OPEN_QUESTIONS.md` | Known unknowns; do not invent answers |
| 4 | `docs/03-product/PRD.md` + `FEATURES.md` | Exact behavior, rules, errors |
| 5 | `docs/04-architecture/ARCHITECTURE.md` + `TECH_STACK.md` | Where code goes |
| 6 | `docs/05-database/DATABASE_SCHEMA.md` | Data model and invariants |
| 7 | `docs/06-api/API_SPECIFICATION.md` | Contracts |
| 8 | `docs/08-security/SECURITY.md` | Non-negotiable security rules |
| 9 | `docs/09-development/CODING_STANDARDS.md` | How code must look |
| 10 | `docs/09-development/TASKS.md` | Your backlog |

Only then read the code you are about to modify.

## 2. Non-Negotiable Rules

1. **Money and loan state machine are critical paths.** Never change the loan status
   machine, payment timing, refund rules, or fee split without an accepted ADR.
2. **Amounts are integers in IRR** everywhere (DB, API, code). Toman is display-only
   (`IRR / 10`). Never use floats for money.
3. **No paid lending in MVP.** Do not build rental pricing, owner payouts, or
   withdrawals. The only money flow is the 20,000 Toman (200,000 IRR) participation fee.
4. **Fund ledger and platform ledger are append-only** and strictly separate. Never
   delete ledger rows; correct with an opposite entry plus a note.
5. **Handover/return codes**: only the designated recipient receives the plaintext code
   by SMS; only the counterparty enters it. Store HMAC-SHA256 hashes only. Never log
   plaintext codes or OTPs.
6. **Phone numbers are private** except via explicit per-loan sharing after acceptance.
   Never expose phone in public APIs, logs, or SEO pages.
7. **Authorization is enforced server-side on every endpoint** using the role matrix in
   `docs/04-architecture/AUTHORIZATION.md`. Frontend hiding is not authorization.
8. **Use migrations** for every schema change (`migrations/`). Never edit applied
   migrations.
9. **All user-facing strings are Persian**, in a single copy module; dates are Jalali,
   digits Persian. Code, identifiers, comments and commit messages are English.
10. **Sandbox-first integrations**: payment and SMS providers run behind adapters; a
    `mock` provider must make the whole flow testable offline.

## 2.A Project Skill Pack (Activation)

Project skills live in `.qoder/skills/<name>/SKILL.md`. Before starting any task,
identify the relevant skills and load only those; combine complementary ones.

| Task touches | Load |
|---|---|
| Loan/request transitions, codes, deadlines, renewals, ratings, disputes | `bss-domain-rules` |
| Rust handlers/services/repos, WebSocket, jobs, adapters | `bss-backend-axum` |
| Migrations, schema, constraints, indexes, queries | `bss-database-seaorm` |
| Pages, components, data fetching, forms, chat client | `bss-frontend-nextjs` |
| Layout, copy, RTL, Jalali/digits, a11y, critical-action UX | `bss-design-rtl` |
| Auth/OTP/JWT, authZ/RBAC, admin, payments/ledger, upload, privacy | `bss-security` (mandatory) |
| Zibal, callbacks, fee split, ledgers, refunds, reconciliation | `bss-payments-ledger` |
| Test planning/writing/running, AC/TC mapping, task acceptance | `bss-testing-qa` |
| Docker, nginx, TLS, env, backups, monitoring, release | `bss-devops` |
| Task planning, layer placement, ADRs, refactor/debt, review | `bss-architecture` |

Rules:
- Any feature touching security-sensitive areas MUST load `bss-security` and pass its
  review before completion; any UI change MUST pass `bss-design-rtl`.
- Tests are mandatory; consult `bss-testing-qa` and run the gate before marking done.
- A skill never overrides this file or the docs; on conflict, docs win and the conflict
  goes to `PROGRESS.md`/`DECISIONS.md`.

## 2.B Design System First Rule (mandatory)

Before implementing any frontend feature, the AI agent MUST:

1. Read the design documentation in `docs/07-design/` — at minimum `DESIGN_SYSTEM.md`,
   `COLOR_PALETTE.md`, `TYPOGRAPHY.md`, `SPACING_AND_LAYOUT.md`, `COMPONENTS.md`,
   `UI_GUIDELINES.md`, `PAGES.md`, and (for UI changes) `ACCESSIBILITY.md` and
   `RESPONSIVE_DESIGN.md`.
2. Use the established design system: semantic tokens/utilities from
   `web/app/globals.css`, the `.type-*` scale, the primitives in `web/components/ui/`,
   and the patterns specified for the page in `PAGES.md`.
3. Not hardcode colors, typography, spacing, radii, shadows, or z-index; not introduce
   a new UI library, font, or styling framework; not deviate from documented component
   behavior without a design note in `docs/07-design/`.
4. If a required design pattern is missing, update the design documentation and design
   tokens (globals.css + `/design` showcase) BEFORE implementing it, then use the new
   pattern everywhere.

Persian RTL, Persian digits, Jalali dates, and WCAG 2.1 AA are part of the design system,
not optional polish. A UI task is not done until `npm run lint`, `npm run typecheck`,
`npm run test`, and `npm run build` pass and the affected screens match the docs.

## 3. Architecture Rules

- One Rust crate (`api/`) with modules: `routes` → `handlers` → `services` →
  `repositories` → SeaORM entities. Handlers contain no SQL and no business rules.
- Services own business rules and transactions. Repositories own queries only.
- One REST version: `/api/v1`. No endpoint exists outside the spec; if you need one,
  update `API_SPECIFICATION.md` first.
- Background jobs (loan expiry, payment deadlines, reminders, refund retries) live in
  `api/src/jobs/`, are idempotent, and are safe to run more than once.
- Web frontend: Next.js App Router. Server Components for public/SEO pages; Client
  Components for interactive app screens. No business rules in the frontend.
- Single API instance in MVP. Real-time chat uses an in-process broadcast channel; do
  not add Redis until an ADR justifies it.

## 4. Task Workflow

1. Pick the next task from `docs/09-development/TASKS.md` honoring dependencies and
   `Priority` (P0 first). Move its `Status` to `in_progress` and record the date.
2. Restate the task as a short checklist (3–7 items) in `PROGRESS.md`.
3. Write or update tests **before or with** the code. Every feature task ships with
   tests. Coverage targets: loan state machine, money ledger, auth, authorization.
4. Implement in small commits. One task = one focused change set.
5. Run the full gate: `cargo fmt --check`, `cargo clippy -- -D warnings`,
   `cargo test`, `npm run lint`, `npm run typecheck`, `npm run test`, E2E where relevant.
6. Update `PROGRESS.md` (status, evidence: commands run, test counts).
7. If behavior changed, update the affected doc **in the same commit**. Docs drift is a
   bug.
8. Mark the task `done` only when its acceptance criteria in `FEATURES.md` and
   `ACCEPTANCE_CRITERIA.md` are met and demonstrated.

Never work on three tasks at once. Never mark a task done because code compiles.

## 5. Definition of Done (per task)

- [ ] Acceptance criteria satisfied and verified with tests or a recorded manual check.
- [ ] Unit + integration tests added; critical paths have failure/edge-case tests.
- [ ] `cargo clippy -D warnings` and `cargo fmt --check` clean; frontend lint/typecheck clean.
- [ ] Authorization matrix verified on every new/changed endpoint.
- [ ] No secrets, tokens, plaintext OTP/codes, or phones in logs.
- [ ] Migrations created and applied forward; rollback path documented.
- [ ] Docs updated (`FEATURES`, `API`, `SCHEMA`, `PAGES`, `TEST_CASES` as applicable).
- [ ] `PROGRESS.md` and, if a decision was made, `DECISIONS.md` updated.

## 6. Invariants to Enforce in Code

Loan:
- A book can have at most one non-terminal loan (`awaiting_payment`, `awaiting_handover`, `active`).
- Accepting a request atomically rejects/expires all other pending requests for the book.
- `awaiting_payment` expires 24h after acceptance; `pending` request expires 48h after creation.
- `awaiting_payment` → `awaiting_handover` only on verified payment success.
- `awaiting_handover` → `active` only on correct handover code entry by the owner.
- `active` → `completed` only on correct return code entry by the borrower.
- Refunds are allowed only while `payment.status = paid` and `handover_confirmed_at IS NULL`.
- After `handover_confirmed_at`, money is non-refundable.
- `due_date = handover_at + book.default_loan_days`; renewal adds 15 days once.
- A borrower may hold at most 2 active/awaiting loans simultaneously.

Money:
- `payments.amount_irr = 200000` (from settings; snapshot the value on the payment row).
- On success: `fund += round(amount * fund_share_percent/100)`, `platform += remainder`.
- On refund: exactly reverse both ledger entries; never partial.
- `fund_ledger` and `platform_ledger` entries are never updated or deleted.
- All payment callbacks are idempotent by provider `track_id`.

Codes/OTP:
- HMAC-SHA256 with server pepper; compare in constant time; TTL 10 min (codes) / 2 min (OTP);
  max 5 attempts; resend cooldown 120 s (codes) / 60 s (OTP); 3 resends/hour (codes).

## 7. When You Get Stuck

- Ambiguous requirement → do **not** invent product behavior. Add an entry to
  `docs/01-project/OPEN_QUESTIONS.md`, pick the safest default only if the task is
  blocked, and mark the task `blocked_needs_decision` in `PROGRESS.md`.
- Missing credentials (Zibal/Melipayamak) → use `mock` adapters and continue.
- Conflicting docs → fix the docs first, record the resolution in `DECISIONS.md`.

## 8. Recording Progress and Decisions

- `PROGRESS.md`: one line per work session (date, task IDs, what changed, tests run,
  blockers). Keep newest at top.
- `DECISIONS.md`: append-only ADRs. Format: ID, date, status, context, decision,
  alternatives, consequences. ADRs are required for: schema shape, API contracts,
  library choices, security mechanisms, money rules, deployment topology.
- `CHANGELOG.md`: user-visible changes at release granularity.

## 9. Commands (expected after scaffold)

```
# backend
cd api && cargo run                     # :8080
cargo test                              # unit + integration
sea-orm-cli migrate up                  # migrations (script: scripts/migrate.sh)
# frontend
cd web && npm run dev                   # :3000 — sandbox mock mode until api/ exists
npm run lint && npm run typecheck && npm run test
npm run build
# everything
docker compose up --build
```

Current state (2026-12-08): `web/` and `api/` both exist. The Rust `api/` crate implements
M1 auth/OTP/sessions, profile + avatar, admin auth, health, reference data, and mock/S3
storage; M2 books/images/search, requests (create/cancel/accept/reject), chat (REST + WS),
notifications, and public profiles; and M3 loans, payments (mock provider + Zibal adapter),
handover/return codes, refunds, renewal, per-loan phone sharing, and background jobs
(expiry, reconcile, reminders, refund retry) against PostgreSQL (see
`docs/09-development/PROGRESS.md`). The Next.js app reads M1/M2 features from the real API
through the server adapter (`web/lib/server/data.ts`); loans/payments/disputes and admin
pages still run on the in-memory mock (`web/server/mock/`) until the M3 frontend switch and
M4. `/test/last-code` exists only when `APP_ENV` is `local`/`test`. The M4 ratings API
(`POST /loans/:id/ratings`, T-039) is implemented and the loan-detail rating UI reads
`can_rate` from the real API. Zibal and Melipayamak adapters exist but real sandbox
credentials are not configured yet; disputes, admin business APIs, and hardening
remain to be built. Never describe mock payment/SMS/chat as production integrations.

## 10. Review Checklist Before Finishing a Session

1. Did I change any behavior not described in docs? → Document it or revert.
2. Does every new endpoint have auth + role check + validation + error codes?
3. Can the loan lifecycle reach an impossible state through my change?
4. Can money be created, lost, or double-counted?
5. Are plaintext OTP/codes/phones absent from logs and responses?
6. Do tests cover the failure paths (expiry, wrong code, refund, race)?
7. Is `PROGRESS.md` accurate?
