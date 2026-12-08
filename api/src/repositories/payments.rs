use chrono::{DateTime, Utc};
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QueryOrder,
    QuerySelect,
};
use uuid::Uuid;

use crate::entities::payments;
use crate::errors::AppResult;

pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    payment: payments::ActiveModel,
) -> AppResult<payments::Model> {
    Ok(payment.insert(conn).await?)
}

pub async fn find_by_id<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<payments::Model>> {
    Ok(payments::Entity::find_by_id(id).one(conn).await?)
}

pub async fn find_by_id_for_update<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<payments::Model>> {
    Ok(payments::Entity::find_by_id(id)
        .lock_exclusive()
        .one(conn)
        .await?)
}

pub async fn find_by_track<C: ConnectionTrait>(
    conn: &C,
    track_id: &str,
) -> AppResult<Option<payments::Model>> {
    Ok(payments::Entity::find()
        .filter(payments::Column::ProviderTrackId.eq(track_id))
        .one(conn)
        .await?)
}

pub async fn find_active_for_loan<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
) -> AppResult<Option<payments::Model>> {
    Ok(payments::Entity::find()
        .filter(payments::Column::LoanId.eq(loan_id))
        .filter(payments::Column::Status.is_in(["pending", "paid"]))
        .order_by_desc(payments::Column::CreatedAt)
        .one(conn)
        .await?)
}

pub async fn find_for_loan<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
) -> AppResult<Vec<payments::Model>> {
    Ok(payments::Entity::find()
        .filter(payments::Column::LoanId.eq(loan_id))
        .order_by_desc(payments::Column::CreatedAt)
        .all(conn)
        .await?)
}

pub async fn save<C: ConnectionTrait>(
    conn: &C,
    payment: payments::ActiveModel,
) -> AppResult<payments::Model> {
    Ok(payment.update(conn).await?)
}

pub async fn list_pending_before<C: ConnectionTrait>(
    conn: &C,
    cutoff: DateTime<Utc>,
    limit: u64,
) -> AppResult<Vec<payments::Model>> {
    Ok(payments::Entity::find()
        .filter(payments::Column::Status.eq("pending"))
        .filter(payments::Column::ProviderTrackId.is_not_null())
        .filter(payments::Column::CreatedAt.lt(cutoff))
        .order_by_asc(payments::Column::CreatedAt)
        .limit(limit)
        .all(conn)
        .await?)
}

pub async fn list_pending_for_loan<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
) -> AppResult<Vec<payments::Model>> {
    Ok(payments::Entity::find()
        .filter(payments::Column::LoanId.eq(loan_id))
        .filter(payments::Column::Status.eq("pending"))
        .all(conn)
        .await?)
}
