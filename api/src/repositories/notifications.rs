use chrono::Utc;
use sea_orm::sea_query::Expr;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, PaginatorTrait, QueryFilter,
    QueryOrder, QuerySelect, Set,
};
use uuid::Uuid;

use crate::entities::notifications;
use crate::errors::AppResult;

#[allow(clippy::too_many_arguments)]
pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    user_id: Uuid,
    kind: &str,
    title: &str,
    body: &str,
    data: serde_json::Value,
) -> AppResult<notifications::Model> {
    Ok(notifications::ActiveModel {
        id: Set(Uuid::now_v7()),
        user_id: Set(user_id),
        kind: Set(kind.to_string()),
        title: Set(title.to_string()),
        body: Set(body.to_string()),
        data: Set(data),
        read_at: Set(None),
        created_at: Set(Utc::now()),
    }
    .insert(conn)
    .await?)
}

pub async fn list<C: ConnectionTrait>(
    conn: &C,
    user_id: Uuid,
    unread_only: bool,
    page: u64,
    limit: u64,
) -> AppResult<(Vec<notifications::Model>, u64)> {
    let mut query = notifications::Entity::find().filter(notifications::Column::UserId.eq(user_id));
    if unread_only {
        query = query.filter(notifications::Column::ReadAt.is_null());
    }
    let total = query.clone().count(conn).await?;
    let rows = query
        .order_by_desc(notifications::Column::CreatedAt)
        .offset((page.saturating_sub(1)) * limit)
        .limit(limit)
        .all(conn)
        .await?;
    Ok((rows, total))
}

pub async fn unread_count<C: ConnectionTrait>(conn: &C, user_id: Uuid) -> AppResult<i64> {
    Ok(notifications::Entity::find()
        .filter(notifications::Column::UserId.eq(user_id))
        .filter(notifications::Column::ReadAt.is_null())
        .count(conn)
        .await? as i64)
}

pub async fn mark_read<C: ConnectionTrait>(
    conn: &C,
    user_id: Uuid,
    id: Uuid,
    at: chrono::DateTime<Utc>,
) -> AppResult<u64> {
    let result = notifications::Entity::update_many()
        .col_expr(notifications::Column::ReadAt, Expr::value(at))
        .filter(notifications::Column::Id.eq(id))
        .filter(notifications::Column::UserId.eq(user_id))
        .filter(notifications::Column::ReadAt.is_null())
        .exec(conn)
        .await?;
    Ok(result.rows_affected)
}

pub async fn mark_all_read<C: ConnectionTrait>(
    conn: &C,
    user_id: Uuid,
    at: chrono::DateTime<Utc>,
) -> AppResult<u64> {
    let result = notifications::Entity::update_many()
        .col_expr(notifications::Column::ReadAt, Expr::value(at))
        .filter(notifications::Column::UserId.eq(user_id))
        .filter(notifications::Column::ReadAt.is_null())
        .exec(conn)
        .await?;
    Ok(result.rows_affected)
}
