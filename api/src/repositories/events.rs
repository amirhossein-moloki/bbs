use sea_orm::{ConnectionTrait, Statement, Value};
use uuid::Uuid;

use crate::entities::loan_events;
use crate::errors::AppResult;
use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};

pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
    kind: &str,
    actor_id: Option<Uuid>,
    metadata: serde_json::Value,
) -> AppResult<()> {
    let statement = Statement::from_sql_and_values(
        conn.get_database_backend(),
        "INSERT INTO loan_events (loan_id, type, actor_id, metadata) VALUES ($1, $2, $3, $4)",
        [
            Value::from(loan_id),
            Value::from(kind),
            Value::Uuid(actor_id.map(Box::new)),
            Value::from(metadata),
        ],
    );
    conn.execute(statement).await?;
    Ok(())
}

/// Writes a job/event marker once per loan; returns false when it already existed.
pub async fn insert_once<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
    kind: &str,
    event_key: &str,
    metadata: serde_json::Value,
) -> AppResult<bool> {
    let statement = Statement::from_sql_and_values(
        conn.get_database_backend(),
        "INSERT INTO loan_events (loan_id, type, event_key, metadata) VALUES ($1, $2, $3, $4) \
         ON CONFLICT DO NOTHING",
        [
            Value::from(loan_id),
            Value::from(kind),
            Value::from(event_key),
            Value::from(metadata),
        ],
    );
    let result = conn.execute(statement).await?;
    Ok(result.rows_affected() > 0)
}

pub async fn has_key<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
    event_key: &str,
) -> AppResult<bool> {
    Ok(loan_events::Entity::find()
        .filter(loan_events::Column::LoanId.eq(loan_id))
        .filter(loan_events::Column::EventKey.eq(event_key))
        .one(conn)
        .await?
        .is_some())
}

pub async fn list_for_loan<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
) -> AppResult<Vec<loan_events::Model>> {
    Ok(loan_events::Entity::find()
        .filter(loan_events::Column::LoanId.eq(loan_id))
        .order_by_asc(loan_events::Column::Id)
        .all(conn)
        .await?)
}

pub async fn latest_kind_like<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
    kinds: &[&str],
) -> AppResult<Option<String>> {
    Ok(loan_events::Entity::find()
        .filter(loan_events::Column::LoanId.eq(loan_id))
        .filter(loan_events::Column::Kind.is_in(kinds.iter().copied()))
        .order_by_desc(loan_events::Column::Id)
        .one(conn)
        .await?
        .map(|event| event.kind))
}
