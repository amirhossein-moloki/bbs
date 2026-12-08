use chrono::Utc;
use sea_orm::{ActiveModelTrait, ConnectionTrait, FromQueryResult, Statement};
use uuid::Uuid;

use crate::entities::{fund_ledger, platform_ledger};
use crate::errors::AppResult;

#[allow(clippy::too_many_arguments)]
pub async fn insert_fund<C: ConnectionTrait>(
    conn: &C,
    kind: &str,
    amount_irr: i64,
    loan_id: Option<Uuid>,
    payment_id: Option<Uuid>,
    refund_id: Option<Uuid>,
    note: Option<&str>,
) -> AppResult<()> {
    fund_ledger::ActiveModel {
        kind: sea_orm::Set(kind.to_string()),
        amount_irr: sea_orm::Set(amount_irr),
        loan_id: sea_orm::Set(loan_id),
        payment_id: sea_orm::Set(payment_id),
        refund_id: sea_orm::Set(refund_id),
        dispute_id: sea_orm::Set(None),
        note: sea_orm::Set(note.map(str::to_string)),
        created_by_admin_id: sea_orm::Set(None),
        created_at: sea_orm::Set(Utc::now()),
        ..Default::default()
    }
    .insert(conn)
    .await?;
    Ok(())
}

#[allow(clippy::too_many_arguments)]
pub async fn insert_platform<C: ConnectionTrait>(
    conn: &C,
    kind: &str,
    amount_irr: i64,
    loan_id: Option<Uuid>,
    payment_id: Option<Uuid>,
    refund_id: Option<Uuid>,
    note: Option<&str>,
) -> AppResult<()> {
    platform_ledger::ActiveModel {
        kind: sea_orm::Set(kind.to_string()),
        amount_irr: sea_orm::Set(amount_irr),
        loan_id: sea_orm::Set(loan_id),
        payment_id: sea_orm::Set(payment_id),
        refund_id: sea_orm::Set(refund_id),
        note: sea_orm::Set(note.map(str::to_string)),
        created_by_admin_id: sea_orm::Set(None),
        created_at: sea_orm::Set(Utc::now()),
        ..Default::default()
    }
    .insert(conn)
    .await?;
    Ok(())
}

#[derive(Debug, FromQueryResult)]
pub struct LedgerTotals {
    pub fund_total: i64,
    pub platform_total: i64,
}

pub async fn totals<C: ConnectionTrait>(conn: &C) -> AppResult<LedgerTotals> {
    let statement = Statement::from_sql_and_values(
        conn.get_database_backend(),
        "SELECT \
           COALESCE((SELECT SUM(amount_irr) FROM fund_ledger), 0)::bigint AS fund_total, \
           COALESCE((SELECT SUM(amount_irr) FROM platform_ledger), 0)::bigint AS platform_total",
        [],
    );
    Ok(LedgerTotals::find_by_statement(statement)
        .one(conn)
        .await?
        .unwrap_or(LedgerTotals {
            fund_total: 0,
            platform_total: 0,
        }))
}
