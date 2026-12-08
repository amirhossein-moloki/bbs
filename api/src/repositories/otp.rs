use chrono::{DateTime, Utc};
use sea_orm::sea_query::Expr;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, PaginatorTrait, QueryFilter,
    QueryOrder, QuerySelect, Set,
};
use uuid::Uuid;

use crate::entities::otp_challenges;
use crate::errors::AppResult;

pub struct NewChallenge {
    pub id: Uuid,
    pub phone: String,
    pub code_hash: String,
    pub max_attempts: i16,
    pub expires_at: DateTime<Utc>,
}

pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    challenge: NewChallenge,
) -> AppResult<otp_challenges::Model> {
    let now = Utc::now();
    Ok(otp_challenges::ActiveModel {
        id: Set(challenge.id),
        phone: Set(challenge.phone),
        purpose: Set("login".to_string()),
        code_hash: Set(challenge.code_hash),
        attempts: Set(0),
        max_attempts: Set(challenge.max_attempts),
        send_count: Set(1),
        expires_at: Set(challenge.expires_at),
        consumed_at: Set(None),
        last_sent_at: Set(now),
        created_at: Set(now),
    }
    .insert(conn)
    .await?)
}

pub async fn find_by_id_for_update<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<otp_challenges::Model>> {
    Ok(otp_challenges::Entity::find_by_id(id)
        .lock_exclusive()
        .one(conn)
        .await?)
}

pub async fn invalidate_active_for_phone<C: ConnectionTrait>(
    conn: &C,
    phone: &str,
    at: DateTime<Utc>,
) -> AppResult<u64> {
    let result = otp_challenges::Entity::update_many()
        .col_expr(otp_challenges::Column::ConsumedAt, Expr::value(at))
        .filter(otp_challenges::Column::Phone.eq(phone))
        .filter(otp_challenges::Column::ConsumedAt.is_null())
        .exec(conn)
        .await?;
    Ok(result.rows_affected)
}

pub async fn count_since<C: ConnectionTrait>(
    conn: &C,
    phone: &str,
    since: DateTime<Utc>,
) -> AppResult<i64> {
    Ok(otp_challenges::Entity::find()
        .filter(otp_challenges::Column::Phone.eq(phone))
        .filter(otp_challenges::Column::CreatedAt.gte(since))
        .count(conn)
        .await? as i64)
}

pub async fn latest_for_phone<C: ConnectionTrait>(
    conn: &C,
    phone: &str,
) -> AppResult<Option<otp_challenges::Model>> {
    Ok(otp_challenges::Entity::find()
        .filter(otp_challenges::Column::Phone.eq(phone))
        .order_by_desc(otp_challenges::Column::CreatedAt)
        .one(conn)
        .await?)
}

pub async fn oldest_since<C: ConnectionTrait>(
    conn: &C,
    phone: &str,
    since: DateTime<Utc>,
) -> AppResult<Option<otp_challenges::Model>> {
    Ok(otp_challenges::Entity::find()
        .filter(otp_challenges::Column::Phone.eq(phone))
        .filter(otp_challenges::Column::CreatedAt.gte(since))
        .order_by_asc(otp_challenges::Column::CreatedAt)
        .one(conn)
        .await?)
}

pub async fn increment_attempts<C: ConnectionTrait>(
    conn: &C,
    model: otp_challenges::Model,
    attempts: i16,
) -> AppResult<otp_challenges::Model> {
    let mut active: otp_challenges::ActiveModel = model.into();
    active.attempts = Set(attempts);
    Ok(active.update(conn).await?)
}

pub async fn consume<C: ConnectionTrait>(
    conn: &C,
    model: otp_challenges::Model,
    at: DateTime<Utc>,
) -> AppResult<otp_challenges::Model> {
    let mut active: otp_challenges::ActiveModel = model.into();
    active.consumed_at = Set(Some(at));
    Ok(active.update(conn).await?)
}

pub async fn purge_older_than<C: ConnectionTrait>(
    conn: &C,
    cutoff: DateTime<Utc>,
) -> AppResult<u64> {
    let result = otp_challenges::Entity::delete_many()
        .filter(otp_challenges::Column::CreatedAt.lt(cutoff))
        .exec(conn)
        .await?;
    Ok(result.rows_affected)
}
