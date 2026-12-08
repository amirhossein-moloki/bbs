use chrono::Utc;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, FromQueryResult, QueryFilter,
    Statement, Value,
};
use uuid::Uuid;

use crate::entities::users;
use crate::errors::AppResult;

pub async fn create_if_absent<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
    phone: &str,
) -> AppResult<()> {
    let statement = Statement::from_sql_and_values(
        conn.get_database_backend(),
        "INSERT INTO users (id, phone) VALUES ($1, $2) ON CONFLICT (phone) DO NOTHING",
        [Value::from(id), Value::from(phone)],
    );
    conn.execute(statement).await?;
    Ok(())
}

pub async fn find_by_id<C: ConnectionTrait>(conn: &C, id: Uuid) -> AppResult<Option<users::Model>> {
    Ok(users::Entity::find_by_id(id).one(conn).await?)
}

pub async fn find_by_phone<C: ConnectionTrait>(
    conn: &C,
    phone: &str,
) -> AppResult<Option<users::Model>> {
    Ok(users::Entity::find()
        .filter(users::Column::Phone.eq(phone))
        .one(conn)
        .await?)
}

pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    user: users::ActiveModel,
) -> AppResult<users::Model> {
    Ok(user.insert(conn).await?)
}

pub async fn save<C: ConnectionTrait>(
    conn: &C,
    user: users::ActiveModel,
) -> AppResult<users::Model> {
    Ok(user.update(conn).await?)
}

pub async fn find_many_by_ids<C: ConnectionTrait>(
    conn: &C,
    ids: &[Uuid],
) -> AppResult<Vec<users::Model>> {
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    Ok(users::Entity::find()
        .filter(users::Column::Id.is_in(ids.iter().copied()))
        .all(conn)
        .await?)
}

#[derive(Debug, FromQueryResult)]
pub struct ProfileStats {
    pub completed_loans: i64,
    pub on_time_returns: i64,
    pub late_returns: i64,
    pub damages: i64,
    pub lost: i64,
    pub avg_rating: Option<f64>,
    pub rating_count: i64,
}

const PROFILE_STATS_SQL: &str = r#"
SELECT
  COALESCE((SELECT COUNT(*) FROM loans l
            WHERE l.borrower_id = $1 AND l.status = 'completed'), 0)::bigint AS completed_loans,
  COALESCE((SELECT COUNT(*) FROM loans l
            WHERE l.borrower_id = $1 AND l.status = 'completed'
              AND l.returned_at IS NOT NULL AND l.due_date IS NOT NULL
              AND l.returned_at::date <= l.due_date), 0)::bigint AS on_time_returns,
  COALESCE((SELECT COUNT(*) FROM loans l
            WHERE l.borrower_id = $1 AND l.status = 'completed'
              AND l.returned_at IS NOT NULL AND l.due_date IS NOT NULL
              AND l.returned_at::date > l.due_date), 0)::bigint AS late_returns,
  COALESCE((SELECT COUNT(*) FROM disputes d
            WHERE d.opened_by = $1 AND d.type = 'damage'
              AND d.status = 'resolved_compensated'), 0)::bigint AS damages,
  COALESCE((SELECT COUNT(*) FROM disputes d
            WHERE d.opened_by = $1 AND d.type = 'loss'
              AND d.status = 'resolved_compensated'), 0)::bigint AS lost,
  (SELECT AVG(r.stars)::float8 FROM ratings r
   WHERE r.ratee_id = $1 AND r.is_hidden = FALSE) AS avg_rating,
  COALESCE((SELECT COUNT(*) FROM ratings r
            WHERE r.ratee_id = $1 AND r.is_hidden = FALSE), 0)::bigint AS rating_count
"#;

pub async fn profile_stats<C: ConnectionTrait>(conn: &C, user_id: Uuid) -> AppResult<ProfileStats> {
    let statement = Statement::from_sql_and_values(
        conn.get_database_backend(),
        PROFILE_STATS_SQL,
        [Value::from(user_id)],
    );
    let stats = ProfileStats::find_by_statement(statement)
        .one(conn)
        .await?
        .unwrap_or(ProfileStats {
            completed_loans: 0,
            on_time_returns: 0,
            late_returns: 0,
            damages: 0,
            lost: 0,
            avg_rating: None,
            rating_count: 0,
        });
    Ok(stats)
}

pub fn new_active_model(phone: String) -> users::ActiveModel {
    use sea_orm::Set;
    let now = Utc::now();
    users::ActiveModel {
        id: Set(Uuid::now_v7()),
        phone: Set(phone),
        display_name: Set(None),
        avatar_key: Set(None),
        city_id: Set(None),
        bio: Set(None),
        status: Set("pending_profile".to_string()),
        suspended_reason: Set(None),
        token_version: Set(1),
        created_at: Set(now),
        updated_at: Set(now),
        deactivated_at: Set(None),
    }
}
