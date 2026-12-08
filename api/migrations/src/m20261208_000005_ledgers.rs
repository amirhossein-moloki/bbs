use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

const UP: &str = r#"
CREATE TABLE fund_ledger (
  id            BIGSERIAL PRIMARY KEY,
  type          TEXT NOT NULL CHECK (type IN ('contribution_in','refund_reversal','compensation_out','adjustment')),
  amount_irr    BIGINT NOT NULL,
  loan_id       UUID REFERENCES loans(id),
  payment_id    UUID REFERENCES payments(id),
  refund_id     UUID REFERENCES refunds(id),
  dispute_id    UUID,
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
"#;

const DOWN: &str = r#"
DROP TABLE IF EXISTS platform_ledger;
DROP TABLE IF EXISTS fund_ledger;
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
