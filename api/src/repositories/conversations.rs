use chrono::{DateTime, Utc};
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, FromQueryResult, QueryFilter,
    Statement, Value,
};
use uuid::Uuid;

use crate::entities::{conversations, messages};
use crate::errors::AppResult;

pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    conversation: conversations::ActiveModel,
) -> AppResult<conversations::Model> {
    Ok(conversation.insert(conn).await?)
}

pub async fn find_by_id<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<conversations::Model>> {
    Ok(conversations::Entity::find_by_id(id).one(conn).await?)
}

pub async fn find_by_request<C: ConnectionTrait>(
    conn: &C,
    request_id: Uuid,
) -> AppResult<Option<conversations::Model>> {
    Ok(conversations::Entity::find()
        .filter(conversations::Column::LoanRequestId.eq(request_id))
        .one(conn)
        .await?)
}

pub async fn find_by_requests<C: ConnectionTrait>(
    conn: &C,
    request_ids: &[Uuid],
) -> AppResult<Vec<conversations::Model>> {
    if request_ids.is_empty() {
        return Ok(Vec::new());
    }
    Ok(conversations::Entity::find()
        .filter(conversations::Column::LoanRequestId.is_in(request_ids.iter().copied()))
        .all(conn)
        .await?)
}

pub async fn insert_message<C: ConnectionTrait>(
    conn: &C,
    message: messages::ActiveModel,
) -> AppResult<messages::Model> {
    Ok(message.insert(conn).await?)
}

pub async fn find_message<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<messages::Model>> {
    Ok(messages::Entity::find_by_id(id).one(conn).await?)
}

pub async fn list_messages<C: ConnectionTrait>(
    conn: &C,
    conversation_id: Uuid,
    before_id: Option<Uuid>,
    limit: u64,
) -> AppResult<Vec<messages::Model>> {
    use sea_orm::{QueryOrder, QuerySelect};
    let mut query =
        messages::Entity::find().filter(messages::Column::ConversationId.eq(conversation_id));
    if let Some(before_id) = before_id {
        if let Some(cursor) = find_message(conn, before_id).await? {
            query = query.filter(messages::Column::CreatedAt.lt(cursor.created_at));
        }
    }
    Ok(query
        .order_by_desc(messages::Column::CreatedAt)
        .limit(limit)
        .all(conn)
        .await?)
}

pub async fn report_message<C: ConnectionTrait>(
    conn: &C,
    message: messages::Model,
) -> AppResult<messages::Model> {
    let mut active: messages::ActiveModel = message.into();
    active.reported_at = sea_orm::Set(Some(Utc::now()));
    Ok(active.update(conn).await?)
}

#[derive(Debug, FromQueryResult)]
pub struct ConversationListRow {
    pub conversation_id: Uuid,
    pub request_id: Uuid,
    pub book_id: Uuid,
    pub counterparty_id: Uuid,
    pub loan_id: Option<Uuid>,
    pub last_message: Option<String>,
    pub updated_at: DateTime<Utc>,
}

const LIST_SQL: &str = r#"
SELECT c.id AS conversation_id,
       r.id AS request_id,
       r.book_id AS book_id,
       CASE WHEN r.owner_id = $1 THEN r.borrower_id ELSE r.owner_id END AS counterparty_id,
       (SELECT l.id FROM loans l WHERE l.request_id = r.id LIMIT 1) AS loan_id,
       (SELECT m.body FROM messages m
         WHERE m.conversation_id = c.id AND m.is_hidden = FALSE
         ORDER BY m.created_at DESC LIMIT 1) AS last_message,
       COALESCE((SELECT MAX(m.created_at) FROM messages m WHERE m.conversation_id = c.id),
                c.created_at) AS updated_at
FROM conversations c
JOIN loan_requests r ON r.id = c.loan_request_id
WHERE r.owner_id = $1 OR r.borrower_id = $1
ORDER BY updated_at DESC
LIMIT $2 OFFSET $3
"#;

pub async fn list_conversations<C: ConnectionTrait>(
    conn: &C,
    user_id: Uuid,
    page: u64,
    limit: u64,
) -> AppResult<(Vec<ConversationListRow>, u64)> {
    let total = TotalRow::find_by_statement(Statement::from_sql_and_values(
        conn.get_database_backend(),
        "SELECT COUNT(*)::bigint AS total FROM (SELECT c.id FROM conversations c \
         JOIN loan_requests r ON r.id = c.loan_request_id \
         WHERE r.owner_id = $1 OR r.borrower_id = $1) t",
        [Value::from(user_id)],
    ))
    .one(conn)
    .await?
    .map_or(0, |row| row.total);
    let statement = Statement::from_sql_and_values(
        conn.get_database_backend(),
        LIST_SQL,
        [
            Value::from(user_id),
            Value::from(limit as i64),
            Value::from((page.saturating_sub(1) * limit) as i64),
        ],
    );
    let rows = ConversationListRow::find_by_statement(statement)
        .all(conn)
        .await?;
    Ok((rows, total.max(0) as u64))
}

#[derive(Debug, FromQueryResult)]
struct TotalRow {
    total: i64,
}
