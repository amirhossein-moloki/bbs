use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter};
use serde_json::Value;

use crate::entities::settings;
use crate::errors::{AppError, AppResult};

pub async fn get<C: ConnectionTrait>(conn: &C, key: &str) -> AppResult<Option<Value>> {
    Ok(settings::Entity::find()
        .filter(settings::Column::Key.eq(key))
        .one(conn)
        .await?
        .map(|row| row.value))
}

pub async fn get_i64<C: ConnectionTrait>(conn: &C, key: &str) -> AppResult<i64> {
    let value = get(conn, key).await?.ok_or(AppError::Internal)?;
    value.as_i64().ok_or(AppError::Internal)
}
