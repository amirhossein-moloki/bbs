use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
use uuid::Uuid;

use crate::entities::ratings;
use crate::errors::AppResult;

pub async fn recent_visible<C: ConnectionTrait>(
    conn: &C,
    ratee_id: Uuid,
    limit: u64,
) -> AppResult<Vec<ratings::Model>> {
    Ok(ratings::Entity::find()
        .filter(ratings::Column::RateeId.eq(ratee_id))
        .filter(ratings::Column::IsHidden.eq(false))
        .order_by_desc(ratings::Column::CreatedAt)
        .limit(limit)
        .all(conn)
        .await?)
}

pub async fn exists_for<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
    rater_id: Uuid,
) -> AppResult<bool> {
    Ok(ratings::Entity::find()
        .filter(ratings::Column::LoanId.eq(loan_id))
        .filter(ratings::Column::RaterId.eq(rater_id))
        .one(conn)
        .await?
        .is_some())
}
