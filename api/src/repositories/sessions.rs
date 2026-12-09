use chrono::{DateTime, Utc};
use sea_orm::sea_query::Expr;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QueryOrder,
    QuerySelect, Set,
};
use uuid::Uuid;

use crate::entities::{admin_sessions, user_sessions};
use crate::errors::AppResult;

pub struct NewUserSession {
    pub id: Uuid,
    pub user_id: Uuid,
    pub refresh_hash: String,
    pub user_agent: Option<String>,
    pub ip_hash: Option<String>,
}

pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    session: NewUserSession,
) -> AppResult<user_sessions::Model> {
    let now = Utc::now();
    Ok(user_sessions::ActiveModel {
        id: Set(session.id),
        user_id: Set(session.user_id),
        refresh_hash: Set(session.refresh_hash),
        refresh_counter: Set(0),
        user_agent: Set(session.user_agent),
        ip_hash: Set(session.ip_hash),
        created_at: Set(now),
        last_used_at: Set(Some(now)),
        revoked_at: Set(None),
        revoked_reason: Set(None),
    }
    .insert(conn)
    .await?)
}

pub async fn find_by_id<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<user_sessions::Model>> {
    Ok(user_sessions::Entity::find_by_id(id).one(conn).await?)
}

pub async fn find_by_id_for_update<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<user_sessions::Model>> {
    Ok(user_sessions::Entity::find_by_id(id)
        .lock_exclusive()
        .one(conn)
        .await?)
}

pub async fn rotate<C: ConnectionTrait>(
    conn: &C,
    model: user_sessions::Model,
    refresh_hash: String,
    counter: i32,
) -> AppResult<user_sessions::Model> {
    let mut active: user_sessions::ActiveModel = model.into();
    active.refresh_hash = Set(refresh_hash);
    active.refresh_counter = Set(counter);
    active.last_used_at = Set(Some(Utc::now()));
    Ok(active.update(conn).await?)
}

pub async fn revoke<C: ConnectionTrait>(
    conn: &C,
    model: user_sessions::Model,
    reason: &str,
    at: DateTime<Utc>,
) -> AppResult<()> {
    let mut active: user_sessions::ActiveModel = model.into();
    active.revoked_at = Set(Some(at));
    active.revoked_reason = Set(Some(reason.to_string()));
    active.update(conn).await?;
    Ok(())
}

pub async fn active_ids<C: ConnectionTrait>(conn: &C, user_id: Uuid) -> AppResult<Vec<Uuid>> {
    let rows = user_sessions::Entity::find()
        .filter(user_sessions::Column::UserId.eq(user_id))
        .filter(user_sessions::Column::RevokedAt.is_null())
        .order_by_desc(user_sessions::Column::CreatedAt)
        .all(conn)
        .await?;
    Ok(rows.into_iter().map(|row| row.id).collect())
}

pub struct NewAdminSession {
    pub id: Uuid,
    pub admin_id: Uuid,
    pub refresh_hash: String,
}

pub async fn insert_admin<C: ConnectionTrait>(
    conn: &C,
    session: NewAdminSession,
) -> AppResult<admin_sessions::Model> {
    let now = Utc::now();
    Ok(admin_sessions::ActiveModel {
        id: Set(session.id),
        admin_id: Set(session.admin_id),
        refresh_hash: Set(session.refresh_hash),
        refresh_counter: Set(0),
        created_at: Set(now),
        last_used_at: Set(Some(now)),
        revoked_at: Set(None),
    }
    .insert(conn)
    .await?)
}

pub async fn find_admin_by_id<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<admin_sessions::Model>> {
    Ok(admin_sessions::Entity::find_by_id(id).one(conn).await?)
}

pub async fn find_admin_by_id_for_update<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<admin_sessions::Model>> {
    Ok(admin_sessions::Entity::find_by_id(id)
        .lock_exclusive()
        .one(conn)
        .await?)
}

pub async fn rotate_admin<C: ConnectionTrait>(
    conn: &C,
    model: admin_sessions::Model,
    refresh_hash: String,
    counter: i32,
) -> AppResult<admin_sessions::Model> {
    let mut active: admin_sessions::ActiveModel = model.into();
    active.refresh_hash = Set(refresh_hash);
    active.refresh_counter = Set(counter);
    active.last_used_at = Set(Some(Utc::now()));
    Ok(active.update(conn).await?)
}

pub async fn revoke_admin<C: ConnectionTrait>(
    conn: &C,
    model: admin_sessions::Model,
    at: DateTime<Utc>,
) -> AppResult<()> {
    let mut active: admin_sessions::ActiveModel = model.into();
    active.revoked_at = Set(Some(at));
    active.update(conn).await?;
    Ok(())
}

pub async fn revoke_all_admin_sessions<C: ConnectionTrait>(
    conn: &C,
    admin_id: Uuid,
    at: DateTime<Utc>,
) -> AppResult<u64> {
    let result = admin_sessions::Entity::update_many()
        .col_expr(admin_sessions::Column::RevokedAt, Expr::value(Some(at)))
        .filter(admin_sessions::Column::AdminId.eq(admin_id))
        .filter(admin_sessions::Column::RevokedAt.is_null())
        .exec(conn)
        .await?;
    Ok(result.rows_affected)
}

pub async fn revoke_all_user_sessions<C: ConnectionTrait>(
    conn: &C,
    user_id: Uuid,
    reason: &str,
    at: DateTime<Utc>,
) -> AppResult<u64> {
    let result = user_sessions::Entity::update_many()
        .col_expr(user_sessions::Column::RevokedAt, Expr::value(Some(at)))
        .col_expr(
            user_sessions::Column::RevokedReason,
            Expr::value(Some(reason.to_string())),
        )
        .filter(user_sessions::Column::UserId.eq(user_id))
        .filter(user_sessions::Column::RevokedAt.is_null())
        .exec(conn)
        .await?;
    Ok(result.rows_affected)
}
