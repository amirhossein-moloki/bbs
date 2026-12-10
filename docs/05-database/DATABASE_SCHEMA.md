# Database Schema

PostgreSQL 16. Conventions:

- UUID v7 primary keys (`gen_random_uuid()` acceptable fallback) unless noted.
- All timestamps `timestamptz` UTC. Money `BIGINT` IRR. Enums as `TEXT + CHECK` for
  migration simplicity.
- Financial/history tables are append-only in practice (no UPDATE/DELETE paths in services).
- Persian search uses `_norm` columns + `pg_trgm`.
- Soft states instead of deletes for books/users; loans/payments never deleted.

`CREATE EXTENSION IF NOT EXISTS pg_trgm;`

---

## 1. Identity

```sql
CREATE TABLE cities (
  id          SMALLSERIAL PRIMARY KEY,
  name_fa     TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE categories (
  id          SMALLSERIAL PRIMARY KEY,
  name_fa     TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order  SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE users (
  id                UUID PRIMARY KEY,
  phone             VARCHAR(11) NOT NULL UNIQUE,
  display_name      VARCHAR(40),
  avatar_key        TEXT,
  city_id           SMALLINT REFERENCES cities(id),
  bio               VARCHAR(200),
  status            TEXT NOT NULL DEFAULT 'pending_profile'
                    CHECK (status IN ('pending_profile','active','suspended','deactivated')),
  suspended_reason  TEXT,
  token_version     INTEGER NOT NULL DEFAULT 1,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deactivated_at    TIMESTAMPTZ,
  CONSTRAINT users_active_profile CHECK (
    status <> 'active' OR (display_name IS NOT NULL AND city_id IS NOT NULL)
  )
);
CREATE INDEX users_status_idx ON users(status);
CREATE INDEX users_city_idx ON users(city_id);

CREATE TABLE user_sessions (
  id               UUID PRIMARY KEY,
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_hash     TEXT NOT NULL,
  refresh_counter  INTEGER NOT NULL DEFAULT 0,
  user_agent       TEXT,
  ip_hash          TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at     TIMESTAMPTZ,
  revoked_at       TIMESTAMPTZ,
  revoked_reason   TEXT
);
CREATE INDEX user_sessions_user_active_idx ON user_sessions(user_id) WHERE revoked_at IS NULL;

CREATE TABLE otp_challenges (
  id            UUID PRIMARY KEY,
  phone         VARCHAR(11) NOT NULL,
  purpose       TEXT NOT NULL DEFAULT 'login',
  code_hash     TEXT NOT NULL,
  attempts      SMALLINT NOT NULL DEFAULT 0,
  max_attempts  SMALLINT NOT NULL DEFAULT 5,
  send_count    SMALLINT NOT NULL DEFAULT 1,
  expires_at    TIMESTAMPTZ NOT NULL,
  consumed_at   TIMESTAMPTZ,
  last_sent_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX otp_phone_created_idx ON otp_challenges(phone, created_at DESC);

CREATE TABLE admin_users (
  id          UUID PRIMARY KEY,
  phone       VARCHAR(11) NOT NULL UNIQUE,
  name        VARCHAR(60) NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('admin','support','dispute_reviewer')),
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE admin_sessions (
  id               UUID PRIMARY KEY,
  admin_id         UUID NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  refresh_hash     TEXT NOT NULL,
  refresh_counter  INTEGER NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at     TIMESTAMPTZ,
  revoked_at       TIMESTAMPTZ
);

CREATE TABLE admin_audit_log (
  id            BIGSERIAL PRIMARY KEY,
  actor_id      UUID REFERENCES admin_users(id),
  action        TEXT NOT NULL,
  target_type   TEXT,
  target_id     TEXT,
  before_json   JSONB,
  after_json    JSONB,
  reason        TEXT,
  ip_hash       TEXT,
  user_agent    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_actor_idx ON admin_audit_log(actor_id, created_at DESC);
CREATE INDEX audit_target_idx ON admin_audit_log(target_type, target_id);
```

## 2. Catalog

```sql
CREATE TABLE authors (
  id          UUID PRIMARY KEY,
  name        VARCHAR(120) NOT NULL,
  name_norm   TEXT NOT NULL UNIQUE,
  created_by  UUID REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE translators (
  id          UUID PRIMARY KEY,
  name        VARCHAR(120) NOT NULL,
  name_norm   TEXT NOT NULL UNIQUE,
  created_by  UUID REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE publishers (
  id          UUID PRIMARY KEY,
  name        VARCHAR(120) NOT NULL,
  name_norm   TEXT NOT NULL UNIQUE,
  created_by  UUID REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE works (
  id            UUID PRIMARY KEY,
  title         VARCHAR(200) NOT NULL,
  title_norm    TEXT NOT NULL,
  author_id     UUID NOT NULL REFERENCES authors(id),
  translator_id UUID REFERENCES translators(id),
  publisher_id  UUID REFERENCES publishers(id),
  isbn          VARCHAR(13) UNIQUE,
  created_by    UUID REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX works_title_author_unique ON works(title_norm, author_id);
CREATE INDEX works_title_trgm ON works USING gin (title_norm gin_trgm_ops);

CREATE TABLE books (
  id                   UUID PRIMARY KEY,
  owner_id             UUID NOT NULL REFERENCES users(id),
  title                VARCHAR(200) NOT NULL,
  title_norm           TEXT NOT NULL,
  author               VARCHAR(120) NOT NULL,
  author_norm          TEXT NOT NULL,
  author_id            UUID NOT NULL REFERENCES authors(id),
  translator           VARCHAR(120),
  translator_norm      TEXT NOT NULL DEFAULT '',
  translator_id        UUID REFERENCES translators(id),
  publisher            VARCHAR(120),
  publisher_norm       TEXT NOT NULL DEFAULT '',
  publisher_id         UUID REFERENCES publishers(id),
  isbn                 VARCHAR(13),
  category_id          SMALLINT NOT NULL REFERENCES categories(id),
  condition            TEXT NOT NULL CHECK (condition IN ('new','good','fair','damaged')),
  city_id              SMALLINT NOT NULL REFERENCES cities(id),
  description          VARCHAR(1000),
  estimated_value_irr  BIGINT CHECK (estimated_value_irr BETWEEN 1000 AND 500000000),
  duration_days        SMALLINT NOT NULL CHECK (duration_days IN (15,30)),
  status               TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','removed')),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  removed_at           TIMESTAMPTZ
);
CREATE INDEX books_browse_idx ON books(status, city_id, created_at DESC);
CREATE INDEX books_owner_idx ON books(owner_id);
CREATE INDEX books_title_trgm ON books USING gin (title_norm gin_trgm_ops);
CREATE INDEX books_author_trgm ON books USING gin (author_norm gin_trgm_ops);
CREATE INDEX books_translator_trgm ON books USING gin (translator_norm gin_trgm_ops);
CREATE INDEX books_publisher_trgm ON books USING gin (publisher_norm gin_trgm_ops);
CREATE INDEX books_author_ref_idx ON books(author_id);
CREATE INDEX books_translator_ref_idx ON books(translator_id);
CREATE INDEX books_publisher_ref_idx ON books(publisher_id);

CREATE TABLE book_images (
  id           UUID PRIMARY KEY,
  book_id      UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  storage_key  TEXT NOT NULL UNIQUE,
  is_cover     BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order   SMALLINT NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX book_images_one_cover ON book_images(book_id) WHERE is_cover;
CREATE INDEX book_images_book_idx ON book_images(book_id, sort_order);
```

In-system catalog (ADR-033): `authors`, `translators`, `publishers`, and `works` grow
organically from what members list. A real starter set (13,494 authors — Iranian plus
foreign literary authors with Persian names — 824 translators,
105 publishers, sourced as documented in `api/data/references/SOURCE.md`) is loaded with
`cargo run --bin seed_references`; the seeder is idempotent and never overwrites
member-contributed names. On book create/update the server upserts reference
rows (`ON CONFLICT (name_norm)`) and inserts/refreshes a `works` row — all inside the
same transaction as the book write. The denormalized `title/author/translator/publisher`
columns on `books` stay as display/search snapshots; the `*_id` columns are the
relational links. `works.isbn` and `books.isbn` are optional, normalized 13-digit
ISBN-13 (ISBN-10 input converted; checksum verified). The `/references/*` suggestion
endpoints read these tables; no manual moderation of the catalog exists in MVP.

## 3. Requests and Loans

```sql
CREATE TABLE loan_requests (
  id            UUID PRIMARY KEY,
  book_id       UUID NOT NULL REFERENCES books(id),
  borrower_id   UUID NOT NULL REFERENCES users(id),
  owner_id      UUID NOT NULL REFERENCES users(id),
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','accepted','rejected','expired','cancelled')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at    TIMESTAMPTZ NOT NULL,
  responded_at  TIMESTAMPTZ,
  cancelled_at  TIMESTAMPTZ
);
CREATE UNIQUE INDEX loan_requests_one_pending
  ON loan_requests(book_id, borrower_id) WHERE status = 'pending';
CREATE INDEX loan_requests_owner_idx ON loan_requests(owner_id, status, created_at DESC);
CREATE INDEX loan_requests_borrower_idx ON loan_requests(borrower_id, status, created_at DESC);
CREATE INDEX loan_requests_expiry_idx ON loan_requests(expires_at) WHERE status = 'pending';

CREATE TABLE loans (
  id                    UUID PRIMARY KEY,
  request_id            UUID NOT NULL UNIQUE REFERENCES loan_requests(id),
  book_id               UUID NOT NULL REFERENCES books(id),
  owner_id              UUID NOT NULL REFERENCES users(id),
  borrower_id           UUID NOT NULL REFERENCES users(id),
  status                TEXT NOT NULL
                        CHECK (status IN ('awaiting_payment','awaiting_handover','active','completed','cancelled','expired')),
  duration_days         SMALLINT NOT NULL CHECK (duration_days IN (15,30)),
  amount_irr            BIGINT NOT NULL CHECK (amount_irr > 0),
  fund_share_percent    SMALLINT NOT NULL CHECK (fund_share_percent BETWEEN 0 AND 100),
  fund_share_irr        BIGINT NOT NULL CHECK (fund_share_irr >= 0),
  platform_share_irr    BIGINT NOT NULL CHECK (platform_share_irr >= 0),
  payment_deadline_at   TIMESTAMPTZ NOT NULL,
  handover_confirmed_at TIMESTAMPTZ,
  due_date              DATE,
  returned_at           TIMESTAMPTZ,
  renewal_count         SMALLINT NOT NULL DEFAULT 0 CHECK (renewal_count BETWEEN 0 AND 1),
  renewed_at            TIMESTAMPTZ,
  cancelled_at          TIMESTAMPTZ,
  cancel_reason         TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT loans_share_sum CHECK (fund_share_irr + platform_share_irr = amount_irr),
  CONSTRAINT loans_active_has_due CHECK (status <> 'active' OR due_date IS NOT NULL)
);
CREATE UNIQUE INDEX loans_one_nonterminal_per_book
  ON loans(book_id) WHERE status IN ('awaiting_payment','awaiting_handover','active');
CREATE INDEX loans_owner_idx ON loans(owner_id, status);
CREATE INDEX loans_borrower_idx ON loans(borrower_id, status);
CREATE INDEX loans_active_due_idx ON loans(due_date) WHERE status = 'active';
CREATE INDEX loans_deadline_idx ON loans(payment_deadline_at) WHERE status = 'awaiting_payment';

CREATE TABLE loan_events (
  id         BIGSERIAL PRIMARY KEY,
  loan_id    UUID NOT NULL REFERENCES loans(id),
  type       TEXT NOT NULL,          -- created, payment_succeeded, handover_confirmed, ...
  event_key  TEXT,                   -- idempotency key for jobs, e.g. reminder_d_minus_2
  actor_id   UUID REFERENCES users(id),
  metadata   JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX loan_events_unique_key ON loan_events(loan_id, event_key) WHERE event_key IS NOT NULL;
CREATE INDEX loan_events_loan_idx ON loan_events(loan_id, created_at);

CREATE TABLE verification_codes (
  id              UUID PRIMARY KEY,
  loan_id         UUID NOT NULL REFERENCES loans(id),
  purpose         TEXT NOT NULL CHECK (purpose IN ('handover','return')),
  code_hash       TEXT NOT NULL,
  sent_to_user_id UUID NOT NULL REFERENCES users(id),
  attempts        SMALLINT NOT NULL DEFAULT 0,
  max_attempts    SMALLINT NOT NULL DEFAULT 5,
  resend_count    SMALLINT NOT NULL DEFAULT 0,
  expires_at      TIMESTAMPTZ NOT NULL,
  consumed_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX verification_codes_active_idx
  ON verification_codes(loan_id, purpose) WHERE consumed_at IS NULL;

CREATE TABLE loan_phone_shares (
  loan_id    UUID NOT NULL REFERENCES loans(id),
  user_id    UUID NOT NULL REFERENCES users(id),
  shared_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  PRIMARY KEY (loan_id, user_id)
);
```

## 4. Payments

```sql
CREATE TABLE payments (
  id                  UUID PRIMARY KEY,
  loan_id             UUID NOT NULL REFERENCES loans(id),
  provider            TEXT NOT NULL DEFAULT 'zibal',
  provider_track_id   TEXT UNIQUE,
  amount_irr          BIGINT NOT NULL CHECK (amount_irr > 0),
  fund_share_percent  SMALLINT NOT NULL,
  fund_share_irr      BIGINT NOT NULL,
  platform_share_irr  BIGINT NOT NULL,
  status              TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending','paid','failed','cancelled','refunded')),
  attempt_no          SMALLINT NOT NULL DEFAULT 1,
  redirect_url        TEXT,
  paid_at             TIMESTAMPTZ,
  failure_reason      TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT payments_split_sum CHECK (fund_share_irr + platform_share_irr = amount_irr)
);
CREATE UNIQUE INDEX payments_one_active_per_loan
  ON payments(loan_id) WHERE status IN ('pending','paid');
CREATE INDEX payments_loan_idx ON payments(loan_id, created_at DESC);

CREATE TABLE refunds (
  id                    UUID PRIMARY KEY,
  payment_id            UUID NOT NULL UNIQUE REFERENCES payments(id),
  amount_irr            BIGINT NOT NULL,
  status                TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending','processing','completed','manual_required','failed')),
  provider              TEXT NOT NULL DEFAULT 'zibal',
  provider_ref          TEXT,
  attempts              SMALLINT NOT NULL DEFAULT 0,
  last_error            TEXT,
  note                  TEXT,
  completed_by_admin_id UUID REFERENCES admin_users(id),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at          TIMESTAMPTZ
);
CREATE INDEX refunds_retry_idx ON refunds(status, updated_at);
```

## 5. Ledgers

```sql
CREATE TABLE fund_ledger (
  id            BIGSERIAL PRIMARY KEY,
  type          TEXT NOT NULL CHECK (type IN ('contribution_in','refund_reversal','compensation_out','adjustment')),
  amount_irr    BIGINT NOT NULL,          -- signed
  loan_id       UUID REFERENCES loans(id),
  payment_id    UUID REFERENCES payments(id),
  refund_id     UUID REFERENCES refunds(id),
  dispute_id    UUID REFERENCES disputes(id),
  note          TEXT,
  created_by_admin_id UUID REFERENCES admin_users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX fund_ledger_created_idx ON fund_ledger(created_at DESC);

CREATE TABLE platform_ledger (
  id            BIGSERIAL PRIMARY KEY,
  type          TEXT NOT NULL CHECK (type IN ('commission_in','refund_reversal','adjustment')),
  amount_irr    BIGINT NOT NULL,
  loan_id       UUID REFERENCES loans(id),
  payment_id    UUID REFERENCES payments(id),
  refund_id     UUID REFERENCES refunds(id),
  note          TEXT,
  created_by_admin_id UUID REFERENCES admin_users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX platform_ledger_created_idx ON platform_ledger(created_at DESC);
```

Note: `disputes` is created later; migrations must add FK constraints in dependency order
(or use a deferred `ALTER TABLE` in the dispute migration).

## 6. Trust and Support

```sql
CREATE TABLE ratings (
  id           UUID PRIMARY KEY,
  loan_id      UUID NOT NULL REFERENCES loans(id),
  rater_id     UUID NOT NULL REFERENCES users(id),
  ratee_id     UUID NOT NULL REFERENCES users(id),
  stars        SMALLINT NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment      VARCHAR(500),
  is_hidden    BOOLEAN NOT NULL DEFAULT FALSE,
  hidden_reason TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (loan_id, rater_id),
  CHECK (rater_id <> ratee_id)
);
CREATE INDEX ratings_ratee_idx ON ratings(ratee_id, created_at DESC);

CREATE TABLE disputes (
  id                      UUID PRIMARY KEY,
  loan_id                 UUID NOT NULL REFERENCES loans(id),
  opened_by               UUID NOT NULL REFERENCES users(id),
  type                    TEXT NOT NULL CHECK (type IN ('damage','loss','other')),
  description             VARCHAR(1500) NOT NULL,
  status                  TEXT NOT NULL DEFAULT 'open'
                          CHECK (status IN ('open','under_review','resolved_no_action','resolved_compensated','closed')),
  decision_note           TEXT,
  compensation_amount_irr BIGINT CHECK (compensation_amount_irr >= 0),
  decided_by              UUID REFERENCES admin_users(id),
  decided_at              TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT disputes_comp_needs_decision
    CHECK (status <> 'resolved_compensated' OR (decided_by IS NOT NULL AND decided_at IS NOT NULL))
);
CREATE UNIQUE INDEX disputes_one_open_per_loan
  ON disputes(loan_id) WHERE status IN ('open','under_review');
CREATE INDEX disputes_queue_idx ON disputes(status, created_at);

CREATE TABLE dispute_evidence (
  id          UUID PRIMARY KEY,
  dispute_id  UUID NOT NULL REFERENCES disputes(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL UNIQUE,
  uploaded_by UUID NOT NULL REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## 7. Communication

```sql
CREATE TABLE conversations (
  id               UUID PRIMARY KEY,
  loan_request_id  UUID NOT NULL UNIQUE REFERENCES loan_requests(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE messages (
  id               UUID PRIMARY KEY,
  conversation_id  UUID NOT NULL REFERENCES conversations(id),
  sender_id        UUID NOT NULL REFERENCES users(id),
  body             VARCHAR(2000) NOT NULL,
  is_hidden        BOOLEAN NOT NULL DEFAULT FALSE,
  hidden_reason    TEXT,
  reported_at      TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX messages_conv_idx ON messages(conversation_id, created_at DESC);

CREATE TABLE notifications (
  id         UUID PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  title      VARCHAR(120) NOT NULL,
  body       VARCHAR(500) NOT NULL,
  data       JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON notifications(user_id, created_at DESC);
CREATE INDEX notifications_unread_idx ON notifications(user_id) WHERE read_at IS NULL;

CREATE TABLE sms_logs (
  id               BIGSERIAL PRIMARY KEY,
  user_id          UUID REFERENCES users(id),
  phone_masked     VARCHAR(20),
  template         TEXT NOT NULL,
  status           TEXT NOT NULL CHECK (status IN ('sent','failed')),
  provider_msg_id  TEXT,
  error            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## 8. Settings

```sql
CREATE TABLE settings (
  key         TEXT PRIMARY KEY,
  value       JSONB NOT NULL,
  updated_by  UUID REFERENCES admin_users(id),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Seeded keys (JSON numbers):

| Key | Default | Unit |
|---|---|---|
| `participation_amount_irr` | 200000 | IRR |
| `fund_share_percent` | 75 | % |
| `compensation_cap_irr` | 10000000 | IRR |
| `payment_deadline_hours` | 24 | h |
| `request_expiry_hours` | 48 | h |
| `active_loans_limit` | 2 | count |
| `renewal_days` | 15 | days |
| `renewal_max_count` | 1 | count |
| `dispute_window_days` | 7 | days |
| `max_book_images` | 3 | count |
| `max_active_listings` | 30 | count |
| `rating_window_days` | 30 | days |

## 9. Seed Data

Cities: `tehran` — تهران (active).
Categories (slug → name): fiction رمان و داستان، classic ادبیات کلاسیک، psychology
روان‌شناسی، business مدیریت و کسب‌وکار، philosophy فلسفه، history تاریخ، social
علوم اجتماعی، academic کتاب دانشگاهی، science مهندسی و علوم پایه، children کودک و
نوجوان، language آموزش زبان، art هنر، religion مذهبی، general عمومی و تخصصی.

Admins are created via a CLI/bootstrap command, never by public registration.

## 10. Invariants Summary

| Invariant | Enforcement |
|---|---|
| One account per phone | UNIQUE(phone) |
| One pending request per (book, borrower) | partial unique |
| One non-terminal loan per book | partial unique |
| One active payment per loan | partial unique |
| One refund per payment | UNIQUE(payment_id) |
| One rating per loan per rater | UNIQUE(loan_id, rater_id) |
| One open dispute per loan | partial unique |
| Share sum equals amount | CHECK |
| Active loan has due date | CHECK |
| Reference health for deletion | FKs; no ON DELETE for loans |

## 11. ERD (simplified)

```mermaid
erDiagram
  users ||--o{ user_sessions : has
  users ||--o{ books : owns
  books ||--o{ book_images : has
  books ||--o{ loan_requests : receives
  users ||--o{ loan_requests : makes
  loan_requests ||--|| loans : converts_to
  loans ||--o{ loan_events : records
  loans ||--o{ verification_codes : issues
  loans ||--o{ payments : requires
  payments ||--o| refunds : may_refund
  loans ||--o{ ratings : yields
  loans ||--o{ disputes : may_open
  disputes ||--o{ dispute_evidence : contains
  loan_requests ||--|| conversations : opens
  conversations ||--o{ messages : contains
  users ||--o{ notifications : receives
  payments ||--o{ fund_ledger : funds
  payments ||--o{ platform_ledger : funds
```

## 12. Retention

- Financial rows (loans, payments, refunds, ledgers, disputes): indefinite (legal).
- Chat messages: retained with loan records; purge 1 year after account deactivation (OQ-15).
- OTP challenges: purge after 24 h (job).
- SMS logs: 6 months (operational).
- Audit log: ≥1 year.
- In-app notifications: 6 months.
