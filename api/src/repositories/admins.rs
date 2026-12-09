use chrono::Utc;
use sea_orm::sea_query::extension::postgres::PgExpr;
use sea_orm::sea_query::Expr;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, Condition, ConnectionTrait, EntityTrait, PaginatorTrait,
    QueryFilter, QueryOrder, QuerySelect, Set,
};
use uuid::Uuid;

use crate::entities::admin_users;
use crate::errors::AppResult;
use crate::utils::phone;

pub async fn find_by_phone<C: ConnectionTrait>(
    conn: &C,
    phone: &str,
) -> AppResult<Option<admin_users::Model>> {
    Ok(admin_users::Entity::find()
        .filter(admin_users::Column::Phone.eq(phone))
        .one(conn)
        .await?)
}

pub async fn find_by_phones<C: ConnectionTrait>(
    conn: &C,
    phones: &[String],
) -> AppResult<Vec<admin_users::Model>> {
    if phones.is_empty() {
        return Ok(Vec::new());
    }
    Ok(admin_users::Entity::find()
        .filter(admin_users::Column::Phone.is_in(phones.iter().cloned()))
        .all(conn)
        .await?)
}

pub async fn find_by_id<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<admin_users::Model>> {
    Ok(admin_users::Entity::find_by_id(id).one(conn).await?)
}

pub async fn find_by_id_for_update<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<admin_users::Model>> {
    Ok(admin_users::Entity::find_by_id(id)
        .lock_exclusive()
        .one(conn)
        .await?)
}

pub async fn lock_active_full_admins<C: ConnectionTrait>(
    conn: &C,
) -> AppResult<Vec<admin_users::Model>> {
    Ok(admin_users::Entity::find()
        .filter(admin_users::Column::Role.eq(admin_users::ROLE_ADMIN))
        .filter(admin_users::Column::IsActive.eq(true))
        .lock_exclusive()
        .all(conn)
        .await?)
}

pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    phone: String,
    name: String,
    role: String,
) -> AppResult<admin_users::Model> {
    Ok(admin_users::ActiveModel {
        id: Set(Uuid::now_v7()),
        phone: Set(phone),
        name: Set(name),
        role: Set(role),
        is_active: Set(true),
        created_at: Set(Utc::now()),
    }
    .insert(conn)
    .await?)
}

pub async fn update<C: ConnectionTrait>(
    conn: &C,
    model: admin_users::ActiveModel,
) -> AppResult<admin_users::Model> {
    Ok(model.update(conn).await?)
}

pub async fn list<C: ConnectionTrait>(
    conn: &C,
    q: Option<&str>,
    role: Option<&str>,
    is_active: Option<bool>,
    page: u64,
    limit: u64,
) -> AppResult<(Vec<admin_users::Model>, u64)> {
    let mut query = admin_users::Entity::find();
    if let Some(role) = role.filter(|value| !value.is_empty() && *value != "all") {
        query = query.filter(admin_users::Column::Role.eq(role));
    }
    if let Some(active) = is_active {
        query = query.filter(admin_users::Column::IsActive.eq(active));
    }
    if let Some(term) = q.map(str::trim).filter(|value| !value.is_empty()) {
        let escaped = escape_like(term);
        let mut cond = Condition::any()
            .add(Expr::col(admin_users::Column::Name).ilike(format!("%{escaped}%")));
        if let Some(digits) = phone::search_digits(term) {
            cond = cond.add(admin_users::Column::Phone.contains(&digits));
        }
        if let Ok(id) = Uuid::parse_str(term) {
            cond = cond.add(admin_users::Column::Id.eq(id));
        }
        query = query.filter(cond);
    }
    let total = query.clone().count(conn).await?;
    let rows = query
        .order_by_desc(admin_users::Column::CreatedAt)
        .offset(page.saturating_sub(1) * limit)
        .limit(limit)
        .all(conn)
        .await?;
    Ok((rows, total))
}

fn escape_like(input: &str) -> String {
    input
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}
