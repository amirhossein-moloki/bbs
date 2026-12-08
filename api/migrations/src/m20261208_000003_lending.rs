use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

const UP: &str = r#"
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
  type       TEXT NOT NULL,
  event_key  TEXT,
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
"#;

const DOWN: &str = r#"
DROP TABLE IF EXISTS loan_phone_shares;
DROP TABLE IF EXISTS verification_codes;
DROP TABLE IF EXISTS loan_events;
DROP TABLE IF EXISTS loans;
DROP TABLE IF EXISTS loan_requests;
"#;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager.get_connection().execute_unprepared(UP).await?;
        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager.get_connection().execute_unprepared(DOWN).await?;
        Ok(())
    }
}
