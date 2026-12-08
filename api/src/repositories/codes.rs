use chrono::{DateTime, Utc};
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, PaginatorTrait, QueryFilter,
    QueryOrder, QuerySelect,
};
use uuid::Uuid;

use crate::entities::verification_codes;
use crate::errors::AppResult;

pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    code: verification_codes::ActiveModel,
) -> AppResult<verification_codes::Model> {
    Ok(code.insert(conn).await?)
}

pub async fn save<C: ConnectionTrait>(
    conn: &C,
    code: verification_codes::ActiveModel,
) -> AppResult<verification_codes::Model> {
    Ok(code.update(conn).await?)
}

pub async fn latest_for_purpose<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
    purpose: &str,
) -> AppResult<Option<verification_codes::Model>> {
    Ok(verification_codes::Entity::find()
        .filter(verification_codes::Column::LoanId.eq(loan_id))
        .filter(verification_codes::Column::Purpose.eq(purpose))
        .order_by_desc(verification_codes::Column::CreatedAt)
        .one(conn)
        .await?)
}

pub async fn latest_active_for_update<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
    purpose: &str,
) -> AppResult<Option<verification_codes::Model>> {
    Ok(verification_codes::Entity::find()
        .filter(verification_codes::Column::LoanId.eq(loan_id))
        .filter(verification_codes::Column::Purpose.eq(purpose))
        .filter(verification_codes::Column::ConsumedAt.is_null())
        .order_by_desc(verification_codes::Column::CreatedAt)
        .lock_exclusive()
        .one(conn)
        .await?)
}

pub async fn invalidate_active<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
    purpose: &str,
    at: DateTime<Utc>,
) -> AppResult<u64> {
    let rows = verification_codes::Entity::find()
        .filter(verification_codes::Column::LoanId.eq(loan_id))
        .filter(verification_codes::Column::Purpose.eq(purpose))
        .filter(verification_codes::Column::ConsumedAt.is_null())
        .all(conn)
        .await?;
    let mut affected = 0;
    for row in rows {
        let mut active: verification_codes::ActiveModel = row.into();
        active.consumed_at = sea_orm::Set(Some(at));
        active.update(conn).await?;
        affected += 1;
    }
    Ok(affected)
}

pub async fn count_since<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
    purpose: &str,
    since: DateTime<Utc>,
) -> AppResult<u64> {
    Ok(verification_codes::Entity::find()
        .filter(verification_codes::Column::LoanId.eq(loan_id))
        .filter(verification_codes::Column::Purpose.eq(purpose))
        .filter(verification_codes::Column::CreatedAt.gte(since))
        .count(conn)
        .await?)
}

pub async fn oldest_since<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
    purpose: &str,
    since: DateTime<Utc>,
) -> AppResult<Option<verification_codes::Model>> {
    Ok(verification_codes::Entity::find()
        .filter(verification_codes::Column::LoanId.eq(loan_id))
        .filter(verification_codes::Column::Purpose.eq(purpose))
        .filter(verification_codes::Column::CreatedAt.gte(since))
        .order_by_asc(verification_codes::Column::CreatedAt)
        .one(conn)
        .await?)
}
