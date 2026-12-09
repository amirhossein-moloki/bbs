use chrono::{Duration, Utc};
use sea_orm::{ActiveModelTrait, Set, TransactionTrait};
use uuid::Uuid;

use crate::entities::ratings;
use crate::errors::{AppError, AppResult};
use crate::repositories::{
    loans as loans_repo, notifications as notifications_repo, ratings as ratings_repo,
    settings as settings_repo,
};
use crate::state::AppState;

pub struct SubmittedRating {
    pub id: Uuid,
    pub loan_id: Uuid,
    pub ratee_id: Uuid,
    pub stars: i16,
    pub comment: Option<String>,
    pub created_at: chrono::DateTime<Utc>,
}

pub async fn submit(
    state: &AppState,
    user_id: Uuid,
    loan_id: Uuid,
    stars: i16,
    comment: Option<String>,
) -> AppResult<SubmittedRating> {
    if !(1..=5).contains(&stars) {
        return Err(AppError::validation_field(
            "stars",
            "امتیاز باید عددی بین ۱ تا ۵ باشد.",
        ));
    }
    let comment = comment
        .map(|text| text.trim().to_string())
        .filter(|text| !text.is_empty());
    if let Some(text) = &comment {
        if text.chars().count() > 500 {
            return Err(AppError::RatingCommentInvalid);
        }
    }

    let txn = state.db.begin().await?;
    let result: AppResult<SubmittedRating> = async {
        let loan = loans_repo::find_by_id_for_update(&txn, loan_id)
            .await?
            .ok_or(AppError::NotFound)?;
        if loan.owner_id != user_id && loan.borrower_id != user_id {
            return Err(AppError::NotFound);
        }
        if loan.status != "completed" {
            return Err(AppError::RatingOnlyCompleted);
        }
        if ratings_repo::exists_for(&txn, loan_id, user_id).await? {
            return Err(AppError::RatingDuplicate);
        }
        let Some(returned_at) = loan.returned_at else {
            return Err(AppError::RatingOnlyCompleted);
        };
        let window = settings_repo::get_i64(&state.db, "rating_window_days").await?;
        if returned_at + Duration::days(window) < Utc::now() {
            return Err(AppError::RatingWindowClosed);
        }

        let ratee_id = if loan.owner_id == user_id {
            loan.borrower_id
        } else {
            loan.owner_id
        };
        let row = ratings::ActiveModel {
            id: Set(Uuid::now_v7()),
            loan_id: Set(loan_id),
            rater_id: Set(user_id),
            ratee_id: Set(ratee_id),
            stars: Set(stars),
            comment: Set(comment),
            is_hidden: Set(false),
            hidden_reason: Set(None),
            created_at: Set(Utc::now()),
        }
        .insert(&txn)
        .await?;
        notifications_repo::insert(
            &txn,
            ratee_id,
            "rating_received",
            "امتیاز جدید دریافت کردید",
            "طرف مقابل شما برای این امانت امتیاز ثبت کرد.",
            serde_json::json!({ "loan_id": loan.id, "rating_id": row.id }),
        )
        .await?;
        Ok(SubmittedRating {
            id: row.id,
            loan_id: row.loan_id,
            ratee_id: row.ratee_id,
            stars: row.stars,
            comment: row.comment,
            created_at: row.created_at,
        })
    }
    .await;
    match result {
        Ok(submitted) => {
            txn.commit().await?;
            Ok(submitted)
        }
        Err(err) => {
            txn.rollback().await?;
            Err(err)
        }
    }
}
