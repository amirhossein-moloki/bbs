use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QueryOrder};

use crate::entities::{categories, cities};
use crate::errors::AppResult;

pub async fn list_cities<C: ConnectionTrait>(conn: &C) -> AppResult<Vec<cities::Model>> {
    Ok(cities::Entity::find()
        .filter(cities::Column::IsActive.eq(true))
        .order_by_asc(cities::Column::Id)
        .all(conn)
        .await?)
}

pub async fn list_categories<C: ConnectionTrait>(conn: &C) -> AppResult<Vec<categories::Model>> {
    Ok(categories::Entity::find()
        .filter(categories::Column::IsActive.eq(true))
        .order_by_asc(categories::Column::SortOrder)
        .all(conn)
        .await?)
}

pub async fn city_by_id<C: ConnectionTrait>(conn: &C, id: i16) -> AppResult<Option<cities::Model>> {
    Ok(cities::Entity::find_by_id(id).one(conn).await?)
}

pub async fn category_by_id<C: ConnectionTrait>(
    conn: &C,
    id: i16,
) -> AppResult<Option<categories::Model>> {
    Ok(categories::Entity::find_by_id(id).one(conn).await?)
}
