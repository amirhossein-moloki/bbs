use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};

use crate::entities::{authors, categories, cities, publishers, translators};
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

/// Finds or creates a named reference row (author/translator/publisher).
/// `ON CONFLICT` keeps concurrent first mentions of the same name safe; the
/// display name is refreshed so the newest spelling wins.
pub async fn find_or_create_named(
    conn: &impl ConnectionTrait,
    table: &str,
    name: &str,
    name_norm: &str,
    created_by: uuid::Uuid,
) -> AppResult<uuid::Uuid> {
    let result = conn
        .query_one(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!(
                "INSERT INTO {table} (id, name, name_norm, created_by) \
                 VALUES (gen_random_uuid(), $1, $2, $3) \
                 ON CONFLICT (name_norm) DO UPDATE SET name = EXCLUDED.name \
                 RETURNING id"
            ),
            [name.into(), name_norm.into(), created_by.into()],
        ))
        .await?;
    let row = result.ok_or(crate::errors::AppError::Internal)?;
    Ok(row.try_get_by_index::<uuid::Uuid>(0)?)
}

pub async fn suggest_authors(
    conn: &impl ConnectionTrait,
    q: &str,
    limit: u64,
) -> AppResult<Vec<authors::Model>> {
    let mut rows = authors::Entity::find()
        .filter(authors::Column::NameNorm.starts_with(q))
        .order_by_asc(authors::Column::NameNorm)
        .limit(limit)
        .all(conn)
        .await?;
    if (rows.len() as u64) < limit {
        let rest = authors::Entity::find()
            .filter(authors::Column::NameNorm.contains(q))
            .order_by_asc(authors::Column::NameNorm)
            .limit(limit)
            .all(conn)
            .await?;
        for row in rest {
            if rows.len() as u64 >= limit {
                break;
            }
            if !row.name_norm.starts_with(q) {
                rows.push(row);
            }
        }
    }
    Ok(rows)
}

pub async fn suggest_translators(
    conn: &impl ConnectionTrait,
    q: &str,
    limit: u64,
) -> AppResult<Vec<translators::Model>> {
    let mut rows = translators::Entity::find()
        .filter(translators::Column::NameNorm.starts_with(q))
        .order_by_asc(translators::Column::NameNorm)
        .limit(limit)
        .all(conn)
        .await?;
    if (rows.len() as u64) < limit {
        let rest = translators::Entity::find()
            .filter(translators::Column::NameNorm.contains(q))
            .order_by_asc(translators::Column::NameNorm)
            .limit(limit)
            .all(conn)
            .await?;
        for row in rest {
            if rows.len() as u64 >= limit {
                break;
            }
            if !row.name_norm.starts_with(q) {
                rows.push(row);
            }
        }
    }
    Ok(rows)
}

pub async fn suggest_publishers(
    conn: &impl ConnectionTrait,
    q: &str,
    limit: u64,
) -> AppResult<Vec<publishers::Model>> {
    let mut rows = publishers::Entity::find()
        .filter(publishers::Column::NameNorm.starts_with(q))
        .order_by_asc(publishers::Column::NameNorm)
        .limit(limit)
        .all(conn)
        .await?;
    if (rows.len() as u64) < limit {
        let rest = publishers::Entity::find()
            .filter(publishers::Column::NameNorm.contains(q))
            .order_by_asc(publishers::Column::NameNorm)
            .limit(limit)
            .all(conn)
            .await?;
        for row in rest {
            if rows.len() as u64 >= limit {
                break;
            }
            if !row.name_norm.starts_with(q) {
                rows.push(row);
            }
        }
    }
    Ok(rows)
}

pub struct WorkSuggestion {
    pub id: uuid::Uuid,
    pub title: String,
    pub author: String,
    pub translator: Option<String>,
    pub publisher: Option<String>,
    pub isbn: Option<String>,
}

pub async fn suggest_works(
    conn: &impl ConnectionTrait,
    q: &str,
    limit: u64,
) -> AppResult<Vec<WorkSuggestion>> {
    let rows = conn
        .query_all(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT w.id, w.title, a.name AS author, t.name AS translator, \
                    p.name AS publisher, w.isbn \
             FROM works w \
             JOIN authors a ON a.id = w.author_id \
             LEFT JOIN translators t ON t.id = w.translator_id \
             LEFT JOIN publishers p ON p.id = w.publisher_id \
             WHERE w.title_norm LIKE $1 OR a.name_norm LIKE $1 OR w.isbn LIKE $1 \
             ORDER BY (w.title_norm LIKE $2) DESC, w.title_norm \
             LIMIT $3",
            [
                format!("%{q}%").into(),
                format!("{q}%").into(),
                limit.into(),
            ],
        ))
        .await?;
    let mut out = Vec::with_capacity(rows.len());
    for row in rows {
        out.push(WorkSuggestion {
            id: row.try_get_by_index(0)?,
            title: row.try_get_by_index(1)?,
            author: row.try_get_by_index(2)?,
            translator: row.try_get_by_index(3)?,
            publisher: row.try_get_by_index(4)?,
            isbn: row.try_get_by_index(5)?,
        });
    }
    Ok(out)
}
