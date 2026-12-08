use chrono::{DateTime, NaiveDate, Utc};
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, PaginatorTrait, QueryFilter,
    QueryOrder, QuerySelect,
};
use uuid::Uuid;

use crate::entities::{loans, payments};
use crate::errors::AppResult;

pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    loan: loans::ActiveModel,
) -> AppResult<loans::Model> {
    Ok(loan.insert(conn).await?)
}

pub async fn save<C: ConnectionTrait>(
    conn: &C,
    loan: loans::ActiveModel,
) -> AppResult<loans::Model> {
    Ok(loan.update(conn).await?)
}

pub async fn find_by_id<C: ConnectionTrait>(conn: &C, id: Uuid) -> AppResult<Option<loans::Model>> {
    Ok(loans::Entity::find_by_id(id).one(conn).await?)
}

pub async fn find_by_id_for_update<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<loans::Model>> {
    Ok(loans::Entity::find_by_id(id)
        .lock_exclusive()
        .one(conn)
        .await?)
}

pub async fn list_for_user<C: ConnectionTrait>(
    conn: &C,
    user_id: Uuid,
    role: Option<&str>,
    statuses: Option<&[&str]>,
    page: u64,
    limit: u64,
) -> AppResult<(Vec<loans::Model>, u64)> {
    let mut query = loans::Entity::find();
    match role {
        Some("owner") => query = query.filter(loans::Column::OwnerId.eq(user_id)),
        Some("borrower") => query = query.filter(loans::Column::BorrowerId.eq(user_id)),
        _ => {
            query = query.filter(
                sea_orm::Condition::any()
                    .add(loans::Column::OwnerId.eq(user_id))
                    .add(loans::Column::BorrowerId.eq(user_id)),
            )
        }
    }
    if let Some(statuses) = statuses {
        query = query.filter(loans::Column::Status.is_in(statuses.iter().copied()));
    }
    let total = query.clone().count(conn).await?;
    let rows = query
        .order_by_desc(loans::Column::CreatedAt)
        .offset((page.saturating_sub(1)) * limit)
        .limit(limit)
        .all(conn)
        .await?;
    Ok((rows, total as u64))
}

pub async fn list_awaiting_payment_before<C: ConnectionTrait>(
    conn: &C,
    cutoff: DateTime<Utc>,
    limit: u64,
) -> AppResult<Vec<loans::Model>> {
    Ok(loans::Entity::find()
        .filter(loans::Column::Status.eq("awaiting_payment"))
        .filter(loans::Column::PaymentDeadlineAt.lte(cutoff))
        .order_by_asc(loans::Column::PaymentDeadlineAt)
        .limit(limit)
        .all(conn)
        .await?)
}

pub async fn list_active_by_due_date<C: ConnectionTrait>(
    conn: &C,
    due_date: NaiveDate,
) -> AppResult<Vec<loans::Model>> {
    Ok(loans::Entity::find()
        .filter(loans::Column::Status.eq("active"))
        .filter(loans::Column::DueDate.eq(due_date))
        .all(conn)
        .await?)
}

pub async fn find_by_request<C: ConnectionTrait>(
    conn: &C,
    request_id: Uuid,
) -> AppResult<Option<loans::Model>> {
    Ok(loans::Entity::find()
        .filter(loans::Column::RequestId.eq(request_id))
        .one(conn)
        .await?)
}

pub async fn find_by_requests<C: ConnectionTrait>(
    conn: &C,
    request_ids: &[Uuid],
) -> AppResult<Vec<loans::Model>> {
    if request_ids.is_empty() {
        return Ok(Vec::new());
    }
    Ok(loans::Entity::find()
        .filter(loans::Column::RequestId.is_in(request_ids.iter().copied()))
        .all(conn)
        .await?)
}

pub async fn nonterminal_for_book<C: ConnectionTrait>(
    conn: &C,
    book_id: Uuid,
) -> AppResult<Option<loans::Model>> {
    Ok(loans::Entity::find()
        .filter(loans::Column::BookId.eq(book_id))
        .filter(loans::Column::Status.is_in(["awaiting_payment", "awaiting_handover", "active"]))
        .one(conn)
        .await?)
}

pub async fn insert_pending_payment<C: ConnectionTrait>(
    conn: &C,
    payment: payments::ActiveModel,
) -> AppResult<payments::Model> {
    Ok(payment.insert(conn).await?)
}
