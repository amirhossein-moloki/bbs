use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

const UP: &str = r#"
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

ALTER TABLE fund_ledger
  ADD CONSTRAINT fund_ledger_dispute_fk FOREIGN KEY (dispute_id) REFERENCES disputes(id);
"#;

const DOWN: &str = r#"
ALTER TABLE fund_ledger DROP CONSTRAINT IF EXISTS fund_ledger_dispute_fk;
DROP TABLE IF EXISTS dispute_evidence;
DROP TABLE IF EXISTS disputes;
DROP TABLE IF EXISTS ratings;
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
