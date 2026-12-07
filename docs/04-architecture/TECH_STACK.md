# Tech Stack

Decision records: DECISIONS.md (ADR-012, ADR-013, ADR-016, ADR-021, ADR-026, ADR-027).

## Backend

| Concern | Choice | Version target | Rationale |
|---|---|---|---|
| Language | Rust (stable) | 1.80+ | Safety, performance, user requirement |
| HTTP framework | Axum | 0.7 | Tokio-native, composable extractors, WS support, simple middleware |
| Async runtime | Tokio | 1.x | Standard |
| ORM / migrations | SeaORM + sea-orm-cli | 1.x | Entities + migrations, Postgres support |
| DB driver | sqlx (via SeaORM) | — | Pooled Postgres |
| Serialization | serde / serde_json | 1.x | Standard |
| Validation | validator | 0.18 | Derive-based request validation |
| Auth tokens | jsonwebtoken | 9.x | HS256 signing |
| Password/hash | hmac + sha2 (codes), argon2 optional | — | Code hashing; no passwords in MVP |
| HTTP client | reqwest | 0.12 | Providers |
| S3 | rust-s3 or aws-sdk-s3 | — | Choose at scaffold; prefer `rust-s3` for MinIO simplicity |
| Logging | tracing + tracing-subscriber | 0.1 / 0.3 | JSON logs |
| IDs | uuid v7 | 1.x | Time-ordered UUIDs |
| Time | time or chrono (with jalali crate for display) | — | UTC storage; Jalali only at presentation |
| Config | dotenvy + envy/manual | — | Env parsing with validation |
| Rate limiting | tower-governor or custom middleware | — | Per-IP/user limits |
| Testing | cargo test + test DB | — | Integration tests against Postgres 16 |
| Mock providers | feature/env-switched modules | — | Offline tests |

## Frontend

| Concern | Choice | Rationale |
|---|---|---|
| Framework | Next.js (App Router) | SSR/SEO for catalog; user requirement |
| Language | TypeScript (strict) | Type safety |
| Styling | Tailwind CSS | Fast, consistent tokens |
| Components | shadcn/ui-style local components (Radix primitives) | Accessible, RTL-friendly |
| Icons | lucide-react | Lightweight, consistent |
| Font | Vazirmatn (self-hosted via next/font/local) | Persian legibility |
| Dates | date-fns-jalali or jalaali-js | Jalali rendering |
| Numbers | Intl.NumberFormat('fa-IR') | Persian digits |
| Forms | react-hook-form + zod | Validation UX |
| Data fetching | Native fetch in Server Components; TanStack Query for client screens | Cache + invalidation |
| Realtime | Native WebSocket + reconnect/backoff | No extra lib |
| State | Server state via Query; minimal local Zustand if needed | Avoid over-engineering |
| Testing | Vitest (unit), Playwright (E2E) | Pragmatic coverage |

## Infrastructure

| Concern | Choice |
|---|---|
| Runtime | Docker Compose (nginx, web, api, db, minio) |
| Reverse proxy | Nginx + Certbot |
| DB | PostgreSQL 16 |
| Object storage | MinIO (S3-compatible) |
| Backups | `pg_dump` cron → private bucket, 14 days |
| Monitoring | `/healthz`, `/readyz`, structured logs, external uptime check |
| CI (optional) | GitHub Actions: fmt, clippy, test, lint, typecheck, build |
| SMS | Melipayamak patterns |
| Payments | Zibal (sandbox + production) |

## Versions Policy

- Pin exact versions in `Cargo.lock` and `package-lock.json`.
- Security updates: monthly review; critical CVE patch within 48 h.
- Major upgrades require an ADR.

## Alternatives Considered

| Area | Rejected | Why |
|---|---|---|
| Backend framework | Actix Web | Ecosystem preference, simpler extractors; both viable |
| ORM | Diesel / SQLx | SeaORM chosen for entity ergonomics with Rust; SQLx acceptable but rejected for MVP |
| Sessions | Redis sessions | Extra service; JWT cookie sufficient (ADR-011) |
| Chat transport | SSE / polling | WS gives bidirectional realtime with Axum support |
| Search | Elasticsearch/Meilisearch | Overkill for MVP scale; trigram sufficient |
| Mobile | React Native / Flutter | 4-week web-only scope |
| Hosting | Foreign VPS | Latency/access risk inside Iran |
| Auth | Email/password | Phone is trust anchor; OTP UX |
