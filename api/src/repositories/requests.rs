use chrono::{DateTime, Utc};
use sea_orm::sea_query::Expr;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, PaginatorTrait, QueryFilter,
    QueryOrder, QuerySelect, Set,
};
use uuid::Uuid;

use crate::entities::{loan_requests, loans};
use crate::errors::AppResult;

pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    request: loan_requests::ActiveModel,
) -> AppResult<loan_requests::Model> {
    Ok(request.insert(conn).await?)
}

pub async fn find_by_id<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<loan_requests::Model>> {
    Ok(loan_requests::Entity::find_by_id(id).one(conn).await?)
}

pub async fn find_by_id_for_update<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<loan_requests::Model>> {
    Ok(loan_requests::Entity::find_by_id(id)
        .lock_exclusive()
        .one(conn)
        .await?)
}

pub async fn pending_exists<C: ConnectionTrait>(
    conn: &C,
    book_id: Uuid,
    borrower_id: Uuid,
) -> AppResult<bool> {
    Ok(loan_requests::Entity::find()
        .filter(loan_requests::Column::BookId.eq(book_id))
        .filter(loan_requests::Column::BorrowerId.eq(borrower_id))
        .filter(loan_requests::Column::Status.eq("pending"))
        .one(conn)
        .await?
        .is_some())
}

pub async fn list_pending_before<C: ConnectionTrait>(
    conn: &C,
    cutoff: DateTime<Utc>,
    limit: u64,
) -> AppResult<Vec<loan_requests::Model>> {
    Ok(loan_requests::Entity::find()
        .filter(loan_requests::Column::Status.eq("pending"))
        .filter(loan_requests::Column::CreatedAt.lt(cutoff))
        .order_by_asc(loan_requests::Column::CreatedAt)
        .limit(limit)
        .all(conn)
        .await?)
}

pub async fn count_nonterminal_loans<C: ConnectionTrait>(
    conn: &C,
    borrower_id: Uuid,
) -> AppResult<u64> {
    Ok(loans::Entity::find()
        .filter(loans::Column::BorrowerId.eq(borrower_id))
        .filter(loans::Column::Status.is_in(["awaiting_payment", "awaiting_handover", "active"]))
        .count(conn)
        .await?)
}

pub async fn save<C: ConnectionTrait>(
    conn: &C,
    request: loan_requests::ActiveModel,
) -> AppResult<loan_requests::Model> {
    Ok(request.update(conn).await?)
}

pub async fn expire_other_pending<C: ConnectionTrait>(
    conn: &C,
    book_id: Uuid,
    except_id: Uuid,
    at: DateTime<Utc>,
) -> AppResult<u64> {
    let result = loan_requests::Entity::update_many()
        .col_expr(loan_requests::Column::Status, Expr::value("expired"))
        .col_expr(loan_requests::Column::RespondedAt, Expr::value(at))
        .filter(loan_requests::Column::BookId.eq(book_id))
        .filter(loan_requests::Column::Status.eq("pending"))
        .filter(loan_requests::Column::Id.ne(except_id))
        .exec(conn)
        .await?;
    Ok(result.rows_affected)
}

pub async fn list_for_user<C: ConnectionTrait>(
    conn: &C,
    user_id: Uuid,
    incoming: bool,
    status: Option<&str>,
    page: u64,
    limit: u64,
) -> AppResult<(Vec<loan_requests::Model>, u64)> {
    let mut query = loan_requests::Entity::find().filter(if incoming {
        loan_requests::Column::OwnerId.eq(user_id)
    } else {
        loan_requests::Column::BorrowerId.eq(user_id)
    });
    if let Some(status) = status {
        query = query.filter(loan_requests::Column::Status.eq(status));
    }
    let total = query.clone().count(conn).await?;
    let rows = query
        .order_by_desc(loan_requests::Column::CreatedAt)
        .offset((page.saturating_sub(1)) * limit)
        .limit(limit)
        .all(conn)
        .await?;
    Ok((rows, total))
}

pub async fn find_by_ids<C: ConnectionTrait>(
    conn: &C,
    ids: &[Uuid],
) -> AppResult<Vec<loan_requests::Model>> {
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    Ok(loan_requests::Entity::find()
        .filter(loan_requests::Column::Id.is_in(ids.iter().copied()))
        .all(conn)
        .await?)
}

pub fn mark_responded(
    request: loan_requests::Model,
    status: &str,
    at: DateTime<Utc>,
) -> loan_requests::ActiveModel {
    let mut active: loan_requests::ActiveModel = request.into();
    active.status = Set(status.to_string());
    active.responded_at = Set(Some(at));
    active
}
