use chrono::Utc;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, Statement, Value,
};
use uuid::Uuid;

use crate::entities::loan_phone_shares;
use crate::errors::AppResult;

pub async fn share<C: ConnectionTrait>(conn: &C, loan_id: Uuid, user_id: Uuid) -> AppResult<()> {
    let statement = Statement::from_sql_and_values(
        conn.get_database_backend(),
        "INSERT INTO loan_phone_shares (loan_id, user_id, shared_at, revoked_at) \
         VALUES ($1, $2, now(), NULL) \
         ON CONFLICT (loan_id, user_id) DO UPDATE SET shared_at = now(), revoked_at = NULL",
        [Value::from(loan_id), Value::from(user_id)],
    );
    conn.execute(statement).await?;
    Ok(())
}

pub async fn revoke<C: ConnectionTrait>(conn: &C, loan_id: Uuid, user_id: Uuid) -> AppResult<bool> {
    let row = loan_phone_shares::Entity::find()
        .filter(loan_phone_shares::Column::LoanId.eq(loan_id))
        .filter(loan_phone_shares::Column::UserId.eq(user_id))
        .filter(loan_phone_shares::Column::RevokedAt.is_null())
        .one(conn)
        .await?;
    let Some(row) = row else {
        return Ok(false);
    };
    let mut active: loan_phone_shares::ActiveModel = row.into();
    active.revoked_at = sea_orm::Set(Some(Utc::now()));
    active.update(conn).await?;
    Ok(true)
}

pub async fn is_shared<C: ConnectionTrait>(
    conn: &C,
    loan_id: Uuid,
    user_id: Uuid,
) -> AppResult<bool> {
    Ok(loan_phone_shares::Entity::find()
        .filter(loan_phone_shares::Column::LoanId.eq(loan_id))
        .filter(loan_phone_shares::Column::UserId.eq(user_id))
        .filter(loan_phone_shares::Column::RevokedAt.is_null())
        .one(conn)
        .await?
        .is_some())
}
