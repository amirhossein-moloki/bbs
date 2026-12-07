# Architecture

## 1. Principles

- One deployable backend service (Rust/Axum); one deployable frontend (Next.js).
- Business rules live in backend services, never in handlers or UI.
- The loan state machine and money ledgers are the highest-risk areas; they are explicit,
  tested, and guarded by DB constraints + service checks.
- External providers (Zibal, Melipayamak, S3) are adapters with `mock` implementations.
- Monolith first; split only when an ADR proves need.

## 2. System Context

```mermaid
flowchart LR
  U[Browser<br/>Next.js] -->|HTTPS| N[Nginx]
  N -->|/| W[Next.js server]
  N -->|/api/v1, /ws| A[Rust API]
  W -->|internal REST| A
  A --> DB[(PostgreSQL 16)]
  A --> S3[(MinIO<br/>public/private)]
  A -->|HTTPS| Z[Zibal]
  A -->|HTTPS| M[MeliPayamak]
  A -->|cron ticks| J[Background jobs<br/>in-process]
```

Same-origin deployment: cookies are set by the API on the public domain; Nginx routes
`/api/*` and `/ws/*` to Rust, everything else to Next.js. Next server-side rendering calls
the API via the internal Docker network URL.

## 3. Containers

| Container | Image (planned) | Port | Notes |
|---|---|---|---|
| `nginx` | nginx:alpine | 80/443 | TLS, routing, upload size limits, basic rate limit |
| `web` | bss-web (Next standalone) | 3000 | SSR + static assets |
| `api` | bss-api (Rust release) | 8080 | REST + WS + jobs |
| `db` | postgres:16 | 5432 | internal only |
| `minio` | minio/minio | 9000 | internal + public asset paths via nginx |

Single VPS. No Redis, no broker (ADR-026).

## 4. Backend Layout

```
api/
├── Cargo.toml
├── migrations/               # sea-orm-cli migrations, append-only
├── src/
│   ├── main.rs               # boot, tracing, config, jobs, router
│   ├── config.rs             # env parsing + validation
│   ├── state.rs              # AppState { db, config, s3, providers, ws_tx }
│   ├── routes/               # route tables per domain, versioned
│   ├── handlers/             # HTTP: extract, validate, call service, map errors
│   ├── services/             # business rules + transactions
│   │   ├── auth.rs books.rs requests.rs loans.rs
│   │   ├── payments.rs refunds.rs ledgers.rs settings.rs
│   │   ├── codes.rs disputes.rs ratings.rs chat.rs
│   │   └── admin.rs audit.rs notifications.rs
│   ├── repositories/         # SeaORM queries only
│   ├── entities/             # SeaORM entities (generated + hand-tuned)
│   ├── jobs/                 # tick loop + each job (idempotent)
│   ├── providers/            # payment/, sms/, storage/ with mock impls
│   ├── middleware/           # auth, admin roles, request_id, rate limit, csrf
│   ├── errors.rs             # AppError + IntoResponse
│   └── utils/                # normalization, jalali, money, hmac
└── tests/                    # integration tests (test DB per suite)
```

Layer rules: handlers never query DB; services never parse HTTP; repositories never
contain business decisions.

## 5. Loan Lifecycle State Machine (binding)

```mermaid
stateDiagram-v2
  [*] --> Pending: borrower creates request
  Pending --> Accepted: owner accepts
  Pending --> Rejected: owner rejects
  Pending --> Expired: 48h
  Pending --> Cancelled: borrower cancels
  Accepted --> AwaitingPayment: loan created
  AwaitingPayment --> AwaitingHandover: payment verified
  AwaitingPayment --> Expired: 24h deadline
  AwaitingPayment --> Cancelled: either party cancels
  AwaitingHandover --> Active: owner enters borrower code
  AwaitingHandover --> Cancelled: either party cancels (refund)
  Active --> Active: renewal (due_date += 15d, once)
  Active --> Completed: borrower enters owner code
  Completed --> [*]
  Cancelled --> [*]
  Expired --> [*]
```

Statuses stored: `loan_requests.status ∈ {pending, accepted, rejected, expired, cancelled}`
and `loans.status ∈ {awaiting_payment, awaiting_handover, active, completed, cancelled, expired}`.
`loans.status = 'expired'` is used only when an accepted loan times out in `awaiting_payment`
(the request row remains `accepted`).
`overdue` is derived (`active && due_date < now`), not stored.

Transition guards (service-level, enforced in one module `loans::transition`):
- Only owner may accept/reject; only within `pending`.
- `awaiting_payment → awaiting_handover` requires payment `paid` for that loan.
- `awaiting_handover → active` requires a correct handover code entry by owner.
- `active → completed` requires a correct return code entry by borrower.
- Cancellation allowed in `awaiting_payment`/`awaiting_handover`; paid → refund.
- All transitions write a `loan_events` row (actor, type, metadata) in the same transaction.

Payment states: `pending → paid → refunded`; `pending → failed|cancelled` on failure/timeout.
Refund states: `pending → processing → completed|manual_required`; retries capped at 3.
Dispute states: `open → under_review → resolved_no_action|resolved_compensated|closed`.

## 6. Money Design

- Amounts: `BIGINT` IRR. Settings hold defaults; **payment row snapshots** amount and
  split percentages at success.
- On payment success (single DB transaction):
  1. Insert `payments` update to `paid` (guarded by `status='pending'`).
  2. Insert `fund_ledger` (+fund_share) and `platform_ledger` (+platform_share).
  3. Set loan `awaiting_handover`; write `loan_events`.
- On refund (single transaction): provider refund success → payment `refunded`, insert
  `fund_ledger` (−fund_share) and `platform_ledger` (−platform_share), loan `cancelled`.
- Ledger rows are immutable; corrections are compensating entries referencing the original.
- Idempotency: payment verify keyed by provider `track_id`; refund keyed by `payment_id`
  (unique). Duplicate webhooks return stored outcome.

## 7. Concurrency and Integrity

- Enforce via DB:
  - `UNIQUE (phone)` on users.
  - Partial unique index: one non-terminal loan per book
    (`CREATE UNIQUE INDEX ... WHERE status IN ('awaiting_payment','awaiting_handover','active')`).
  - Partial unique index: one pending request per (book_id, borrower_id).
  - Unique active payment per loan (`WHERE status IN ('pending','paid')`).
  - Unique refund per payment.
  - Unique rating per (loan_id, rater_id).
  - Unique active verification code per (loan_id, purpose).
- Enforce via service transactions with `SELECT … FOR UPDATE` on the loan row for every
  transition (accept, pay verify, handover confirm, return confirm, cancel, refund).
- Jobs claim work with `FOR UPDATE SKIP LOCKED` and a `job_marker` in `loan_events` to
  guarantee at-most-once side effects (SMS, ledger, notifications).

## 8. Background Jobs

One tick loop every 60 s (`JOB_TICK_SECONDS`) running sequentially:

| Job | Query | Side effects |
|---|---|---|
| expire_requests | pending & expires_at < now | status expired, notify both |
| expire_payments | awaiting_payment & payment_deadline < now | loan expired, book released, cancel pending payments |
| reminders | active loans at D-2/D0/D+3/D+7 | SMS + in-app once (marker per loan+type) |
| reconcile_payments | pending payments older than 5 min | provider verify → apply success/failure |
| retry_refunds | refunds pending/processing | provider refund retry ×3 → manual |

Job failures are logged with `job` and `entity_id`; a failed job never blocks others.

## 9. Realtime Chat

- On WebSocket connect: authenticate cookie, verify participant of conversation.
- Server subscribes the socket to a `tokio::sync::broadcast` channel keyed by conversation.
- On message insert (REST `POST`), broadcast `message.created` with message JSON.
- Client fallback: polling `GET /conversations/:id/messages?before_id=` every 10 s when WS
  is unavailable. REST history is the source of truth.
- No typing indicators, read receipts, attachments, edits, or deletes in MVP.

## 10. Search

- Normalize Persian at write and query time: unify Arabic/Persian chars (ي→ی، ك→ک),
  strip diacritics and ZWNJ for indexing, lowercase Latin.
- `pg_trgm` GIN indexes on `title_norm`, `author_norm`; `ILIKE '%q%'` with trigram support.
- Filters: city, category, condition. Sort: newest.
- MySQL-style FTS is not used; no Elasticsearch in MVP.

## 11. Storage

| Bucket | Content | Access |
|---|---|---|
| `bss-public` | book images, avatars | public read via Nginx/`S3_PUBLIC_BASE_URL`; random UUID filenames |
| `bss-private` | dispute evidence | API-issued signed URLs, TTL 10 min; participants/reviewers only |

Uploads validated by magic bytes, size ≤5 MB, allowed MIME list; image re-encoding optional
post-MVP. Orphan cleanup job: images not linked after 24 h are deleted (post-MVP nice-to-have).

## 12. Security Boundaries

- Public: landing, catalog, book detail, legal pages, auth endpoints (rate-limited).
- Authenticated user: profile, books own, requests, loans own, chat participant, notifications.
- Admin surface: separate route tree, role middleware, audit on every mutation.
- Provider callbacks: unauthenticated but verified server-side; idempotent.
- No PII in logs; phones masked (`0912***4567`) where operational visibility is required.

## 13. Observability

- Structured JSON logs (`tracing`): timestamp, level, request_id, route, status, latency_ms,
  user_id (internal, not phone), error_code.
- `/healthz` (liveness) and `/readyz` (DB + storage ping).
- Optional Prometheus-compatible counters behind a feature flag (post-MVP).
- Admin dashboard reads aggregate SQL views, not logs.

## 14. Scaling Path (post-MVP)

1. Move chat broadcast to Redis pub/sub or NATS when running >1 API instance.
2. Add read replicas for catalog/search.
3. Move jobs to a dedicated worker process with a queue table.
4. Add CDN for public images.
5. Split catalog service if traffic warrants (ADR required).

## 15. Known Limits (accepted for MVP)

- Single API instance; restarts drop WebSocket connections (clients reconnect).
- Jobs run in-process; downtime pauses reminders (no catch-up beyond next tick).
- No offline support; SMS is the only out-of-app channel.
- No automated compensation payouts; fund money moves by manual admin action.
