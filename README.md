# BSS — Book Sharing Platform

BSS is a local two-sided marketplace for lending physical books between people in Iran.
The MVP launches in **Tehran**, web-only (responsive), Persian (RTL, Jalali calendar).

Lending is **free** (no rental fee). Every accepted loan requires a **non-refundable
20,000 Toman participation payment** (stored in IRR) collected through **Zibal** before
physical handover. The amount is split between the **compensation fund** and the
**platform** (share configurable by an admin, default 75/25).

Physical handover and return are verified with **two SMS one-time codes per loan**
(handover code goes to the borrower, entered by the owner; return code goes to the
owner, entered by the borrower).

The platform does not own book inventory, does not provide logistics, and does not
run paid lending in the MVP.

## Status

Documentation baseline (v0.1.0) and **frontend design foundation** are in place
(T-010 partial): design docs in `docs/07-design/`, Next.js app in `web/` with design
tokens, Persian/Jalali formatting, and UI primitives. Product screens and the backend
are next. See [docs/09-development/PROGRESS.md](docs/09-development/PROGRESS.md).

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router) + TypeScript, Tailwind CSS, RTL |
| Backend | Rust + Axum, REST + WebSocket |
| Database / ORM | PostgreSQL 16 + SeaORM |
| Auth | Phone OTP + JWT in HttpOnly cookies |
| Payments | Zibal (sandbox-capable adapter) |
| SMS | Melipayamak |
| Storage | S3-compatible (MinIO on the VPS) |
| Deploy | Docker Compose + Nginx + TLS on an Iranian VPS |

## Repository Layout

```
.
├── README.md
├── AGENTS.md            # central operating instructions for AI coding agents
├── CLAUDE.md            # pointer for Claude-based tooling
├── GEMINI.md            # pointer for Gemini-based tooling
├── .env.example
├── .gitignore
├── docs/
│   ├── 01-project/      # overview, glossary, decisions, open questions
│   ├── 02-business/     # business requirements, personas
│   ├── 03-product/      # PRD, SRS, features, flows, use cases
│   ├── 04-architecture/ # architecture, stack, authN/Z, integrations, errors
│   ├── 05-database/     # schema
│   ├── 06-api/          # REST + WebSocket specification
│   ├── 07-design/       # design system, UI guidelines, pages, components
│   ├── 08-security/     # security requirements
│   ├── 09-development/  # standards, plan, tasks, progress
│   ├── 10-testing/      # strategy, cases, acceptance, QA checklist
│   └── 11-deployment/   # deployment, environment, changelog
├── scripts/             # operational scripts (added during implementation)
├── tests/               # cross-cutting E2E/acceptance assets (added during implementation)
└── web/                 # Next.js app (frontend foundation)
    ├── app/             # App Router: root layout, landing placeholder, /design reference
    ├── components/      # ui/ primitives, format/ (Money, JalaliDate), design/ showcase
    ├── lib/             # cn, Persian/Jalali formatters, copy module
    ├── public/fonts/    # self-hosted Vazirmatn (OFL)
    └── tests/           # Vitest unit tests (formatting)
```

## Documentation Map

Start here, in this order:

1. [docs/01-project/PROJECT_OVERVIEW.md](docs/01-project/PROJECT_OVERVIEW.md)
2. [docs/01-project/DECISIONS.md](docs/01-project/DECISIONS.md)
3. [docs/03-product/PRD.md](docs/03-product/PRD.md)
4. [docs/03-product/FEATURES.md](docs/03-product/FEATURES.md)
5. [docs/04-architecture/ARCHITECTURE.md](docs/04-architecture/ARCHITECTURE.md)
6. [docs/05-database/DATABASE_SCHEMA.md](docs/05-database/DATABASE_SCHEMA.md)
7. [docs/06-api/API_SPECIFICATION.md](docs/06-api/API_SPECIFICATION.md)
8. [docs/07-design/DESIGN_SYSTEM.md](docs/07-design/DESIGN_SYSTEM.md) (design docs index)
9. [docs/09-development/IMPLEMENTATION_PLAN.md](docs/09-development/IMPLEMENTATION_PLAN.md)
10. [docs/09-development/TASKS.md](docs/09-development/TASKS.md)

## Local Development

`.env.dev` is a ready-to-run local preset (mock payment/SMS/storage, SKIP_OTP,
dev-only secrets). `cargo run` loads it automatically; override with
`ENV_FILE=<path> cargo run` or use `.env` as a fallback.

```bash
docker compose up -d db minio # infrastructure only
cd api && cargo run           # backend on :8080, loads ../.env.dev
cd web && npm run dev         # frontend on :3000
```

Demo login: any valid Iranian mobile + code `000000` (SKIP_OTP, local/test only).
Swagger UI: http://localhost:3000/api/v1/docs

### Admin CLI (`bss-admin`)

```bash
./scripts/bss-admin create --phone 09123456789 --name "مدیر سیستم" --role admin
./scripts/bss-admin create                 # interactive prompt (TTY)
./scripts/bss-admin promote --phone 09121234567 --role support
./scripts/bss-admin list --active
./scripts/bss-admin update --phone 09121234567 --role dispute_reviewer
./scripts/bss-admin disable --phone 09121234567 --reason "پایان همکاری"
./scripts/bss-admin enable --phone 09121234567
```

Exact commands are finalized in [docs/11-deployment/ENVIRONMENT.md](docs/11-deployment/ENVIRONMENT.md).

## Legal / Operational Prerequisites

- Zibal merchant account (legal entity available — confirmed).
- Melipayamak account with approved OTP/reminder patterns.
- Fund model must be reviewed by a lawyer before public launch (see DECISIONS.md).
- Terms of Service, Privacy Policy, Lending Rules and Fund Rules pages are mandatory.

## License

Proprietary. All rights reserved.
