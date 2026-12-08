# Environments

## 1. Environments

| Env | Purpose | Providers | URL |
|---|---|---|---|
| local | development | mock (payment/SMS/storage) | http://localhost:3000 |
| test | CI integration | mock | ephemeral |
| staging | pre-release validation | Zibal sandbox, SMS test, real storage | https://staging.<domain> |
| production | pilot | real Zibal, Melipayamak, MinIO | https://<domain> |

`APP_ENV` controls guards: production refuses `mock` providers and requires `COOKIE_SECURE=true`.

## 2. Required Environment Variables

Full template: `.env.example`. Summary:

| Group | Variables |
|---|---|
| Core | APP_ENV, APP_URL, API_URL, API_INTERNAL_URL, APP_NAME, DEFAULT_CITY, LOG_LEVEL |
| DB | DATABASE_URL, DATABASE_MAX_CONNECTIONS |
| Auth | JWT_SECRET, ACCESS_TOKEN_TTL_MINUTES, REFRESH_TOKEN_TTL_DAYS, OTP_PEPPER, CODE_PEPPER, OTP_*, CODE_* |
| Cookies | COOKIE_DOMAIN, COOKIE_SECURE, COOKIE_SAMESITE |
| Payments | PAYMENT_PROVIDER, ZIBAL_MERCHANT, ZIBAL_BASE_URL, ZIBAL_CALLBACK_URL, ZIBAL_SANDBOX |
| SMS | SMS_PROVIDER, MELIPAYAMAK_* (username, password, from, pattern body IDs) |
| Storage | S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY, S3_SECRET_KEY, S3_BUCKET_PUBLIC, S3_BUCKET_PRIVATE, S3_PUBLIC_BASE_URL, S3_SIGNED_URL_TTL_SECONDS |
| Uploads | MAX_IMAGE_BYTES, MAX_BOOK_IMAGES, MAX_DISPUTE_EVIDENCE |
| Business seed | PARTICIPATION_AMOUNT_IRR, FUND_SHARE_PERCENT, COMPENSATION_CAP_IRR, PAYMENT_DEADLINE_HOURS, REQUEST_EXPIRY_HOURS, ACTIVE_LOANS_LIMIT, RENEWAL_DAYS, RENEWAL_MAX_COUNT, DISPUTE_WINDOW_DAYS |
| Jobs | JOBS_ENABLED, JOB_TICK_SECONDS, REMINDER_DAYS_BEFORE, OVERDUE_REMINDER_DAYS |
| Web | NEXT_PUBLIC_APP_NAME, NEXT_PUBLIC_API_BASE, NEXT_PUBLIC_ENABLE_ADMIN, NEXT_PUBLIC_CHAT_WS_URL (optional; unset → chat polling) |
| Sandbox | BSS_DISABLE_MOCK_PAYMENTS=1 disables `/payment/mock` and `POST /payments/mock/complete` |
| Limits | RATE_GLOBAL_PER_MINUTE, RATE_AUTH_PER_MINUTE, RATE_UPLOAD_PER_MINUTE |

## 3. Local Setup

Prerequisites: Docker, Rust (stable), Node 22+, sea-orm-cli, cargo-watch (optional).

```bash
cp .env.example .env
docker compose up -d db minio      # infra only
cd api && cargo run                # :8080, runs migrations
cd web && npm install && npm run dev
```

## 3.A Frontend-only sandbox (current state)

The `api/` crate does not exist yet. The web app runs standalone against its in-process
mock layer; no database, network calls, or provider credentials are required.

```bash
cd web
npm install
npm run dev        # http://localhost:3000 — mock OTP 123456, codes 123456
```

- Seeded admin phones: `09120000001` (admin), `09120000002` (support),
  `09120000003` (dispute_reviewer); OTP is always `123456` in the sandbox.
- Payment mock UI lives at `/payment/mock`; disable with `BSS_DISABLE_MOCK_PAYMENTS=1`.
- All data is in-memory and resets on restart. This mode must never be deployed as a
  production backend.

Seed: migrations insert cities/categories/settings. Create a local admin:

```bash
cd api && cargo run --bin admin-cli -- create --phone 09120000000 --name "Admin" --role admin
```

## 4. Test Environment

- `DATABASE_URL` points to a disposable database per CI run.
- `PAYMENT_PROVIDER=mock`, `SMS_PROVIDER=mock`, `APP_ENV=test`.
- Mock code retrieval only via a guarded test endpoint (secret header) or in-memory
  assertions; never exposed in staging/production.
- Tests must not require network access.

## 5. Database

- Postgres 16, UTF-8, `Asia/Tehran` only for display (DB stores UTC).
- Extensions: `pg_trgm`.
- Connection pool: 20 (api), separate pool for jobs if added.
- Migrations run at boot or via script; forward-only.
- Seed idempotency: `ON CONFLICT DO NOTHING` for reference data.

## 6. Storage

- Buckets created at bootstrap: `bss-public`, `bss-private`, `bss-backups`.
- Public read policy on `bss-public`; private bucket only via signed URLs.
- In local, MinIO console at `:9001` (dev only).

## 7. Cookies and Domains

- `COOKIE_DOMAIN` = registrable domain once chosen.
- Access cookie path `/`; refresh cookie path `/api/v1/auth`.
- Staging uses its own domain or host; never share cookies across environments.

## 8. Secrets Management

- Local: `.env` (gitignored).
- Server: `.env` file with `chmod 600`, owned by deploy user; or Docker secrets.
- No secrets in images, logs, or CI artifacts.
- Separate Zibal/SMS credentials per environment where provider supports it.

## 9. Time and Locale

- Server timezone UTC; container TZ=UTC.
- All business date calculations for due dates use Tehran calendar date.
- UI formatting: `fa-IR`, Jalali, Persian digits; Latin digits accepted in inputs.

## 10. Changing Settings

Runtime business settings live in the `settings` table, not env. Env seed values apply only
on first migration. Admins edit settings via the panel; changes are audited and affect new
operations only.
