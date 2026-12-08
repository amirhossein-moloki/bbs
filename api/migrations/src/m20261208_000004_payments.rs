use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

const UP: &str = r#"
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
"#;

const DOWN: &str = r#"
DROP TABLE IF EXISTS refunds;
DROP TABLE IF EXISTS payments;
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
