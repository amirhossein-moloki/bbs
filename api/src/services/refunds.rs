use chrono::Utc;
use sea_orm::{ActiveModelTrait, Set, TransactionTrait};
use uuid::Uuid;

use crate::entities::refunds;
use crate::errors::{AppError, AppResult};
use crate::providers::payment::RefundOutcome;
use crate::repositories::{
    events, ledgers, loans as loans_repo, notifications as notifications_repo,
    payments as payments_repo, refunds as refunds_repo,
};
use crate::state::AppState;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RefundAttempt {
    Completed,
    Processing,
    ManualRequired,
}

impl RefundAttempt {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Completed => "completed",
            Self::Processing => "processing",
            Self::ManualRequired => "manual_required",
        }
    }
}

/// Creates the single refund row for a paid payment inside the caller's transaction.
pub async fn create_pending<C: sea_orm::ConnectionTrait>(
    conn: &C,
    payment: &crate::entities::payments::Model,
    note: Option<&str>,
) -> AppResult<refunds::Model> {
    if let Some(existing) = refunds_repo::find_by_payment(conn, payment.id).await? {
        return Ok(existing);
    }
    let now = Utc::now();
    Ok(refunds::ActiveModel {
        id: Set(Uuid::now_v7()),
        payment_id: Set(payment.id),
        amount_irr: Set(payment.amount_irr),
        status: Set("pending".to_string()),
        provider: Set(payment.provider.clone()),
        provider_ref: Set(None),
        attempts: Set(0),
        last_error: Set(None),
        note: Set(note.map(str::to_string)),
        completed_by_admin_id: Set(None),
        created_at: Set(now),
        updated_at: Set(now),
        completed_at: Set(None),
    }
    .insert(conn)
    .await?)
}

pub async fn attempt(state: &AppState, refund_id: Uuid) -> AppResult<RefundAttempt> {
    let Some(refund) = refunds_repo::find_by_id(&state.db, refund_id).await? else {
        return Ok(RefundAttempt::ManualRequired);
    };
    match refund.status.as_str() {
        "completed" => return Ok(RefundAttempt::Completed),
        "manual_required" => return Ok(RefundAttempt::ManualRequired),
        _ => {}
    }
    let Some(payment) = payments_repo::find_by_id(&state.db, refund.payment_id).await? else {
        return Err(AppError::Internal);
    };
    if payment.status == "refunded" {
        mark_completed(state, refund.id, payment.id, None).await?;
        return Ok(RefundAttempt::Completed);
    }
    let Some(track_id) = payment.provider_track_id.as_deref() else {
        return record_failure(state, refund.id, "missing_track_id").await;
    };

    match state.payment.refund(track_id, refund.amount_irr).await {
        Ok(RefundOutcome::Completed { provider_ref }) => {
            mark_completed(state, refund.id, payment.id, provider_ref).await?;
            Ok(RefundAttempt::Completed)
        }
        Ok(RefundOutcome::Failed { reason }) => record_failure(state, refund.id, &reason).await,
        Err(_) => record_failure(state, refund.id, "provider_error").await,
    }
}

async fn mark_completed(
    state: &AppState,
    refund_id: Uuid,
    payment_id: Uuid,
    provider_ref: Option<String>,
) -> AppResult<()> {
    let txn = state.db.begin().await?;
    let result = async {
        let refund = refunds_repo::find_by_id_for_update(&txn, refund_id)
            .await?
            .ok_or(AppError::Internal)?;
        let payment = payments_repo::find_by_id_for_update(&txn, payment_id)
            .await?
            .ok_or(AppError::Internal)?;
        let loan = loans_repo::find_by_id_for_update(&txn, payment.loan_id)
            .await?
            .ok_or(AppError::Internal)?;

        let now = Utc::now();
        if refund.status != "completed" {
            let attempts = refund.attempts.saturating_add(1);
            let mut refund_active: refunds::ActiveModel = refund.into();
            refund_active.status = Set("completed".to_string());
            refund_active.provider_ref = Set(provider_ref);
            refund_active.attempts = Set(attempts);
            refund_active.completed_at = Set(Some(now));
            refund_active.updated_at = Set(now);
            refund_active.update(&txn).await?;
        }
        if payment.status != "refunded" {
            let mut payment_active: crate::entities::payments::ActiveModel = payment.clone().into();
            payment_active.status = Set("refunded".to_string());
            payment_active.updated_at = Set(now);
            payment_active.update(&txn).await?;

            ledgers::insert_fund(
                &txn,
                "refund_reversal",
                -payment.fund_share_irr,
                Some(loan.id),
                Some(payment.id),
                Some(refund_id),
                Some("refund"),
            )
            .await?;
            ledgers::insert_platform(
                &txn,
                "refund_reversal",
                -payment.platform_share_irr,
                Some(loan.id),
                Some(payment.id),
                Some(refund_id),
                Some("refund"),
            )
            .await?;

            events::insert(
                &txn,
                loan.id,
                "refund_completed",
                None,
                serde_json::json!({ "refund_id": refund_id, "amount_irr": payment.amount_irr }),
            )
            .await?;
            notifications_repo::insert(
                &txn,
                loan.borrower_id,
                "refund_completed",
                "مبلغ مشارکت بازگردانده شد",
                "مبلغ پرداختی به حساب شما بازگشت.",
                serde_json::json!({ "loan_id": loan.id, "refund_id": refund_id }),
            )
            .await?;
            notifications_repo::insert(
                &txn,
                loan.owner_id,
                "refund_completed",
                "امانت لغو و مبلغ بازگردانده شد",
                "این امانت لغو شد و هزینه مشارکت به کتاب‌دوست بازگشت.",
                serde_json::json!({ "loan_id": loan.id, "refund_id": refund_id }),
            )
            .await?;
        }
        Ok(())
    }
    .await;
    match result {
        Ok(()) => {
            txn.commit().await?;
            Ok(())
        }
        Err(err) => {
            txn.rollback().await.ok();
            Err(err)
        }
    }
}

async fn record_failure(
    state: &AppState,
    refund_id: Uuid,
    reason: &str,
) -> AppResult<RefundAttempt> {
    let Some(refund) = refunds_repo::find_by_id(&state.db, refund_id).await? else {
        return Ok(RefundAttempt::ManualRequired);
    };
    let attempts = refund.attempts.saturating_add(1);
    let status = if attempts >= 3 {
        tracing::warn!(refund_id = %refund.id, "refund requires manual handling");
        "manual_required"
    } else {
        "pending"
    };
    let mut active: refunds::ActiveModel = refund.into();
    active.attempts = Set(attempts);
    active.status = Set(status.to_string());
    active.last_error = Set(Some(reason.to_string()));
    active.updated_at = Set(Utc::now());
    active.update(&state.db).await?;
    Ok(if status == "manual_required" {
        RefundAttempt::ManualRequired
    } else {
        RefundAttempt::Processing
    })
}

pub async fn retry_due(state: &AppState) -> AppResult<u32> {
    let cutoff = Utc::now() - chrono::Duration::minutes(5);
    let due = refunds_repo::list_retryable(&state.db, cutoff, 20).await?;
    let mut retried = 0;
    for refund in due {
        if attempt(state, refund.id).await.is_ok() {
            retried += 1;
        }
    }
    Ok(retried)
}
