use chrono::{DateTime, Utc};
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QueryOrder,
    QuerySelect,
};
use uuid::Uuid;

use crate::entities::refunds;
use crate::errors::AppResult;

pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    refund: refunds::ActiveModel,
) -> AppResult<refunds::Model> {
    Ok(refund.insert(conn).await?)
}

pub async fn find_by_id<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<refunds::Model>> {
    Ok(refunds::Entity::find_by_id(id).one(conn).await?)
}

pub async fn find_by_id_for_update<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<refunds::Model>> {
    Ok(refunds::Entity::find_by_id(id)
        .lock_exclusive()
        .one(conn)
        .await?)
}

pub async fn find_by_payment<C: ConnectionTrait>(
    conn: &C,
    payment_id: Uuid,
) -> AppResult<Option<refunds::Model>> {
    Ok(refunds::Entity::find()
        .filter(refunds::Column::PaymentId.eq(payment_id))
        .one(conn)
        .await?)
}

pub async fn save<C: ConnectionTrait>(
    conn: &C,
    refund: refunds::ActiveModel,
) -> AppResult<refunds::Model> {
    Ok(refund.update(conn).await?)
}

pub async fn list_retryable<C: ConnectionTrait>(
    conn: &C,
    before: DateTime<Utc>,
    limit: u64,
) -> AppResult<Vec<refunds::Model>> {
    Ok(refunds::Entity::find()
        .filter(refunds::Column::Status.is_in(["pending", "processing"]))
        .filter(refunds::Column::UpdatedAt.lt(before))
        .order_by_asc(refunds::Column::UpdatedAt)
        .limit(limit)
        .all(conn)
        .await?)
}
