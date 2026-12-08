use chrono::Utc;
use sea_orm::{ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, Set};
use uuid::Uuid;

use crate::entities::admin_users;
use crate::errors::AppResult;

pub async fn find_by_phone<C: ConnectionTrait>(
    conn: &C,
    phone: &str,
) -> AppResult<Option<admin_users::Model>> {
    Ok(admin_users::Entity::find()
        .filter(admin_users::Column::Phone.eq(phone))
        .one(conn)
        .await?)
}

pub async fn find_by_id<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<admin_users::Model>> {
    Ok(admin_users::Entity::find_by_id(id).one(conn).await?)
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
