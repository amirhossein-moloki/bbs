use chrono::{Duration, Utc};
use sea_orm::{ActiveModelTrait, Set, TransactionTrait};
use uuid::Uuid;

use crate::entities::{loans, payments, users};
use crate::errors::{AppError, AppResult};
use crate::providers::payment::{CreatePayment, VerifyOutcome};
use crate::repositories::{
    events, ledgers, loans as loans_repo, notifications as notifications_repo,
    payments as payments_repo, settings as settings_repo,
};
use crate::state::AppState;

pub struct PaymentInit {
    pub payment_id: Uuid,
    pub redirect_url: String,
    pub amount_irr: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CallbackStatus {
    Paid,
    Failed,
    Pending,
}

impl CallbackStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Paid => "paid",
            Self::Failed => "failed",
            Self::Pending => "pending",
        }
    }
}

pub struct CallbackResult {
    pub status: CallbackStatus,
    pub loan_id: Option<Uuid>,
}

pub async fn init(state: &AppState, user: &users::Model, loan_id: Uuid) -> AppResult<PaymentInit> {
    let loan = loans_repo::find_by_id(&state.db, loan_id)
        .await?
        .ok_or(AppError::NotFound)?;
    if loan.borrower_id != user.id {
        return Err(AppError::Forbidden);
    }
    match loan.status.as_str() {
        "awaiting_payment" => {}
        "awaiting_handover" | "active" | "completed" => return Err(AppError::AlreadyPaid),
        _ => return Err(AppError::PaymentNotAllowed),
    }
    let now = Utc::now();
    if loan.payment_deadline_at <= now {
        return Err(AppError::PaymentDeadlinePassed);
    }

    let payment = match payments_repo::find_active_for_loan(&state.db, loan.id).await? {
        Some(payment) if payment.status == "paid" => return Err(AppError::AlreadyPaid),
        Some(payment) => payment,
        None => {
            let amount = loan.amount_irr;
            payments_repo::insert(
                &state.db,
                payments::ActiveModel {
                    id: Set(Uuid::now_v7()),
                    loan_id: Set(loan.id),
                    provider: Set(state.payment.kind().to_string()),
                    provider_track_id: Set(None),
                    amount_irr: Set(amount),
                    fund_share_percent: Set(loan.fund_share_percent),
                    fund_share_irr: Set(loan.fund_share_irr),
                    platform_share_irr: Set(loan.platform_share_irr),
                    status: Set("pending".to_string()),
                    attempt_no: Set(1),
                    redirect_url: Set(None),
                    paid_at: Set(None),
                    failure_reason: Set(None),
                    created_at: Set(now),
                    updated_at: Set(now),
                },
            )
            .await?
        }
    };

    // A gateway session is single-use; a retry becomes a fresh attempt row so at most
    // one pending payment exists per loan (partial unique index guarantees it).
    let payment = if payment.provider_track_id.is_some() {
        let mut previous: payments::ActiveModel = payment.into();
        previous.status = Set("failed".to_string());
        previous.failure_reason = Set(Some("retry_requested".to_string()));
        previous.updated_at = Set(now);
        let previous = previous.update(&state.db).await?;
        payments_repo::insert(
            &state.db,
            payments::ActiveModel {
                id: Set(Uuid::now_v7()),
                loan_id: Set(loan.id),
                provider: Set(state.payment.kind().to_string()),
                provider_track_id: Set(None),
                amount_irr: Set(previous.amount_irr),
                fund_share_percent: Set(previous.fund_share_percent),
                fund_share_irr: Set(previous.fund_share_irr),
                platform_share_irr: Set(previous.platform_share_irr),
                status: Set("pending".to_string()),
                attempt_no: Set(previous.attempt_no.saturating_add(1)),
                redirect_url: Set(None),
                paid_at: Set(None),
                failure_reason: Set(None),
                created_at: Set(now),
                updated_at: Set(now),
            },
        )
        .await?
    } else {
        payment
    };

    let description = format!("هزینه مشارکت امانت کتاب {}", loan.id);
    let callback_url = state.config.zibal_callback_url.clone();
    let request = CreatePayment {
        amount_irr: payment.amount_irr,
        order_id: payment.id.to_string(),
        callback_url,
        description,
        mobile: Some(user.phone.clone()),
    };
    let info = match state.payment.request(request).await {
        Ok(info) => info,
        Err(_) => {
            let mut failed: payments::ActiveModel = payment.into();
            failed.status = Set("failed".to_string());
            failed.failure_reason = Set(Some("provider_request_failed".to_string()));
            failed.updated_at = Set(now);
            let _ = failed.update(&state.db).await;
            return Err(AppError::PaymentProviderFailed);
        }
    };

    let amount_irr = payment.amount_irr;
    let payment_id = payment.id;
    let mut active: payments::ActiveModel = payment.into();
    active.provider = Set(state.payment.kind().to_string());
    active.provider_track_id = Set(Some(info.track_id));
    active.redirect_url = Set(Some(info.redirect_url.clone()));
    active.updated_at = Set(now);
    active.update(&state.db).await?;

    Ok(PaymentInit {
        payment_id,
        redirect_url: info.redirect_url,
        amount_irr,
    })
}

pub async fn handle_callback(state: &AppState, track_id: &str) -> AppResult<CallbackResult> {
    let Some(payment) = payments_repo::find_by_track(&state.db, track_id).await? else {
        return Ok(CallbackResult {
            status: CallbackStatus::Failed,
            loan_id: None,
        });
    };
    if payment.status == "paid" || payment.status == "refunded" {
        let status = if payment.status == "paid" {
            CallbackStatus::Paid
        } else {
            CallbackStatus::Failed
        };
        return Ok(CallbackResult {
            status,
            loan_id: Some(payment.loan_id),
        });
    }
    if payment.status != "pending" {
        return Ok(CallbackResult {
            status: CallbackStatus::Failed,
            loan_id: Some(payment.loan_id),
        });
    }

    let outcome = state.payment.verify(track_id).await;
    match outcome {
        Ok(VerifyOutcome::Paid { amount_irr, .. }) => {
            if amount_irr != payment.amount_irr {
                tracing::error!(
                    payment_id = %payment.id,
                    "payment amount mismatch on callback"
                );
                mark_failed(state, payment.id, "amount_mismatch").await?;
                return Ok(CallbackResult {
                    status: CallbackStatus::Failed,
                    loan_id: Some(payment.loan_id),
                });
            }
            let loan_id = apply_paid(state, payment.id).await?;
            Ok(CallbackResult {
                status: CallbackStatus::Paid,
                loan_id: Some(loan_id),
            })
        }
        Ok(VerifyOutcome::Failed { reason }) => {
            mark_failed(state, payment.id, &reason).await?;
            Ok(CallbackResult {
                status: CallbackStatus::Failed,
                loan_id: Some(payment.loan_id),
            })
        }
        Ok(VerifyOutcome::Pending) => Ok(CallbackResult {
            status: CallbackStatus::Pending,
            loan_id: Some(payment.loan_id),
        }),
        Err(_) => Err(AppError::PaymentProviderFailed),
    }
}

pub async fn mark_failed(state: &AppState, payment_id: Uuid, reason: &str) -> AppResult<()> {
    let Some(payment) = payments_repo::find_by_id(&state.db, payment_id).await? else {
        return Ok(());
    };
    if payment.status != "pending" {
        return Ok(());
    }
    let mut active: payments::ActiveModel = payment.into();
    active.status = Set("failed".to_string());
    active.failure_reason = Set(Some(reason.to_string()));
    active.updated_at = Set(Utc::now());
    active.update(&state.db).await?;
    Ok(())
}

async fn apply_paid(state: &AppState, payment_id: Uuid) -> AppResult<Uuid> {
    let txn = state.db.begin().await?;
    let result = async {
        let payment = payments_repo::find_by_id_for_update(&txn, payment_id)
            .await?
            .ok_or(AppError::Internal)?;
        let loan = loans_repo::find_by_id_for_update(&txn, payment.loan_id)
            .await?
            .ok_or(AppError::Internal)?;
        if payment.status == "paid" {
            return Ok(loan.id);
        }
        if payment.status != "pending" {
            return Err(AppError::PaymentNotAllowed);
        }

        let now = Utc::now();
        let mut payment_active: payments::ActiveModel = payment.clone().into();
        payment_active.status = Set("paid".to_string());
        payment_active.paid_at = Set(Some(now));
        payment_active.updated_at = Set(now);
        payment_active.update(&txn).await?;

        if loan.status == "awaiting_payment" {
            let mut loan_active: loans::ActiveModel = loan.clone().into();
            loan_active.status = Set("awaiting_handover".to_string());
            loan_active.updated_at = Set(now);
            loan_active.update(&txn).await?;
        }

        ledgers::insert_fund(
            &txn,
            "contribution_in",
            payment.fund_share_irr,
            Some(loan.id),
            Some(payment.id),
            None,
            Some("participation_fee"),
        )
        .await?;
        ledgers::insert_platform(
            &txn,
            "commission_in",
            payment.platform_share_irr,
            Some(loan.id),
            Some(payment.id),
            None,
            Some("participation_fee"),
        )
        .await?;

        events::insert(
            &txn,
            loan.id,
            "payment_succeeded",
            Some(loan.borrower_id),
            serde_json::json!({
                "payment_id": payment.id,
                "amount_irr": payment.amount_irr,
            }),
        )
        .await?;

        notifications_repo::insert(
            &txn,
            loan.borrower_id,
            "payment_succeeded",
            "پرداخت با موفقیت انجام شد",
            "مبلغ مشارکت پرداخت شد؛ با مالک کتاب برای تحویل هماهنگ کنید.",
            serde_json::json!({ "loan_id": loan.id }),
        )
        .await?;
        notifications_repo::insert(
            &txn,
            loan.owner_id,
            "payment_received",
            "هزینه مشارکت پرداخت شد",
            "کتاب‌دوست هزینه مشارکت را پرداخت کرد؛ کد تحویل را صادر کنید.",
            serde_json::json!({ "loan_id": loan.id }),
        )
        .await?;

        Ok(loan.id)
    }
    .await;

    match result {
        Ok(loan_id) => {
            txn.commit().await?;
            Ok(loan_id)
        }
        Err(err) => {
            txn.rollback().await.ok();
            Err(err)
        }
    }
}

pub async fn mock_complete(
    state: &AppState,
    user_id: Uuid,
    payment_id: Uuid,
    success: bool,
) -> AppResult<String> {
    let payment = payments_repo::find_by_id(&state.db, payment_id)
        .await?
        .ok_or(AppError::NotFound)?;
    let loan = loans_repo::find_by_id(&state.db, payment.loan_id)
        .await?
        .ok_or(AppError::NotFound)?;
    if loan.borrower_id != user_id {
        return Err(AppError::NotFound);
    }
    let Some(track_id) = payment.provider_track_id.as_deref() else {
        return Err(AppError::PaymentNotAllowed);
    };
    if !state.payment.set_mock_outcome(track_id, success) {
        return Err(AppError::NotFound);
    }
    Ok(format!(
        "{}/api/v1/payments/callback?trackId={}",
        state.config.api_url.as_str().trim_end_matches('/'),
        track_id
    ))
}

/// Used by cancel/refund paths to keep the settings snapshot readable in one place.
pub async fn settings_snapshot(state: &AppState) -> AppResult<(i64, i64)> {
    let amount = settings_repo::get_i64(&state.db, "participation_amount_irr").await?;
    let percent = settings_repo::get_i64(&state.db, "fund_share_percent").await?;
    Ok((amount, percent))
}

pub fn payment_deadline(now: chrono::DateTime<Utc>, hours: i64) -> chrono::DateTime<Utc> {
    now + Duration::hours(hours)
}
