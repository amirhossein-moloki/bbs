use chrono::{Duration, Utc};
use sea_orm::{ActiveModelTrait, Set, TransactionTrait};
use uuid::Uuid;

use crate::entities::{conversations, loan_requests, loans, payments, users};
use crate::errors::{AppError, AppResult};
use crate::repositories::{
    books as books_repo, conversations as conversations_repo, events, loans as loans_repo,
    notifications as notifications_repo, requests as requests_repo, settings as settings_repo,
    users as users_repo,
};
use crate::state::AppState;

pub struct CreatedRequest {
    pub request: loan_requests::Model,
    pub conversation_id: Uuid,
}

pub async fn create(
    state: &AppState,
    borrower: &users::Model,
    book_id: Uuid,
) -> AppResult<CreatedRequest> {
    if !crate::services::profile::is_onboarded(borrower) {
        return Err(AppError::ProfileIncomplete);
    }
    let book = books_repo::find_by_id(&state.db, book_id)
        .await?
        .ok_or(AppError::BookNotFound)?;
    if book.status != "active" {
        return Err(AppError::RequestNotAvailable);
    }
    if book.owner_id == borrower.id {
        return Err(AppError::RequestOwnBook);
    }
    if loans_repo::nonterminal_for_book(&state.db, book_id)
        .await?
        .is_some()
    {
        return Err(AppError::RequestNotAvailable);
    }
    if requests_repo::pending_exists(&state.db, book_id, borrower.id).await? {
        return Err(AppError::DuplicateRequest);
    }

    let loan_limit = settings_repo::get_i64(&state.db, "active_loans_limit").await?;
    let active = requests_repo::count_nonterminal_loans(&state.db, borrower.id).await?;
    if active >= loan_limit as u64 {
        return Err(AppError::ActiveLoanLimit);
    }

    let expiry_hours = settings_repo::get_i64(&state.db, "request_expiry_hours").await?;
    let now = Utc::now();
    let request_id = Uuid::now_v7();
    let conversation_id = Uuid::now_v7();
    let expires_at = now + Duration::hours(expiry_hours);

    let txn = state.db.begin().await?;
    let request = requests_repo::insert(
        &txn,
        loan_requests::ActiveModel {
            id: Set(request_id),
            book_id: Set(book_id),
            borrower_id: Set(borrower.id),
            owner_id: Set(book.owner_id),
            status: Set("pending".to_string()),
            created_at: Set(now),
            expires_at: Set(expires_at),
            responded_at: Set(None),
            cancelled_at: Set(None),
        },
    )
    .await;
    let request = match request {
        Ok(request) => request,
        Err(err) => {
            txn.rollback().await.ok();
            if requests_repo::pending_exists(&state.db, book_id, borrower.id).await? {
                return Err(AppError::DuplicateRequest);
            }
            return Err(err);
        }
    };
    conversations_repo::insert(
        &txn,
        conversations::ActiveModel {
            id: Set(conversation_id),
            loan_request_id: Set(request.id),
            created_at: Set(now),
        },
    )
    .await?;
    notifications_repo::insert(
        &txn,
        book.owner_id,
        "request_received",
        "درخواست امانت جدید",
        "یک درخواست برای کتاب شما ثبت شد.",
        serde_json::json!({ "request_id": request.id, "book_id": book_id }),
    )
    .await?;
    txn.commit().await?;

    Ok(CreatedRequest {
        request,
        conversation_id,
    })
}

pub async fn cancel(state: &AppState, user_id: Uuid, request_id: Uuid) -> AppResult<String> {
    let txn = state.db.begin().await?;
    let result = async {
        let request = requests_repo::find_by_id_for_update(&txn, request_id)
            .await?
            .ok_or(AppError::RequestNotFound)?;
        if request.borrower_id != user_id {
            return Err(AppError::Forbidden);
        }
        let now = Utc::now();
        match request.status.as_str() {
            "pending" => {
                let mut active: loan_requests::ActiveModel = request.into();
                active.status = Set("cancelled".to_string());
                active.cancelled_at = Set(Some(now));
                active.responded_at = Set(Some(now));
                let saved = requests_repo::save(&txn, active).await?;
                Ok((saved, None))
            }
            "accepted" => {
                let loan = loans_repo::find_by_request(&txn, request.id).await?;
                let Some(loan) = loan.filter(|loan| loan.status == "awaiting_payment") else {
                    return Err(AppError::InvalidState);
                };
                let mut loan_active: loans::ActiveModel = loan.into();
                loan_active.status = Set("cancelled".to_string());
                loan_active.cancelled_at = Set(Some(now));
                loan_active.cancel_reason = Set(Some("borrower_cancelled".to_string()));
                loan_active.updated_at = Set(now);
                let loan = loan_active.update(&txn).await?;

                let mut request_active: loan_requests::ActiveModel = request.into();
                request_active.status = Set("cancelled".to_string());
                request_active.cancelled_at = Set(Some(now));
                request_active.responded_at = Set(Some(now));
                let saved = requests_repo::save(&txn, request_active).await?;
                Ok((saved, Some(loan)))
            }
            _ => Err(AppError::InvalidState),
        }
    }
    .await;

    match result {
        Ok((request, loan)) => {
            notifications_repo::insert(
                &txn,
                request.owner_id,
                "request_cancelled",
                "درخواست لغو شد",
                "درخواست امانت توسط کتاب‌دوست لغو شد.",
                serde_json::json!({ "request_id": request.id, "loan_id": loan.as_ref().map(|l| l.id) }),
            )
            .await?;
            txn.commit().await?;
            Ok(request.status)
        }
        Err(err) => {
            txn.rollback().await.ok();
            Err(err)
        }
    }
}

pub struct AcceptedLoan {
    pub loan: loans::Model,
    pub request: loan_requests::Model,
}

pub async fn accept(state: &AppState, owner_id: Uuid, request_id: Uuid) -> AppResult<AcceptedLoan> {
    let amount_irr = settings_repo::get_i64(&state.db, "participation_amount_irr").await?;
    let fund_percent = settings_repo::get_i64(&state.db, "fund_share_percent").await?;
    let deadline_hours = settings_repo::get_i64(&state.db, "payment_deadline_hours").await?;
    let fund_share_irr = (amount_irr * fund_percent + 50) / 100;
    let platform_share_irr = amount_irr - fund_share_irr;

    let txn = state.db.begin().await?;
    let result = async {
        let request = requests_repo::find_by_id_for_update(&txn, request_id)
            .await?
            .ok_or(AppError::RequestNotFound)?;
        if request.owner_id != owner_id {
            return Err(AppError::Forbidden);
        }
        if request.status != "pending" {
            return Err(AppError::RequestAlreadyHandled);
        }
        let book = books_repo::find_by_id_for_update(&txn, request.book_id)
            .await?
            .ok_or(AppError::BookNotFound)?;
        if book.status != "active" {
            return Err(AppError::BookOnLoan);
        }
        if loans_repo::nonterminal_for_book(&txn, book.id)
            .await?
            .is_some()
        {
            return Err(AppError::BookOnLoan);
        }

        let now = Utc::now();
        let loan = loans_repo::insert(
            &txn,
            loans::ActiveModel {
                id: Set(Uuid::now_v7()),
                request_id: Set(request.id),
                book_id: Set(book.id),
                owner_id: Set(request.owner_id),
                borrower_id: Set(request.borrower_id),
                status: Set("awaiting_payment".to_string()),
                duration_days: Set(book.duration_days),
                amount_irr: Set(amount_irr),
                fund_share_percent: Set(fund_percent as i16),
                fund_share_irr: Set(fund_share_irr),
                platform_share_irr: Set(platform_share_irr),
                payment_deadline_at: Set(now + Duration::hours(deadline_hours)),
                handover_confirmed_at: Set(None),
                due_date: Set(None),
                returned_at: Set(None),
                renewal_count: Set(0),
                renewed_at: Set(None),
                cancelled_at: Set(None),
                cancel_reason: Set(None),
                created_at: Set(now),
                updated_at: Set(now),
            },
        )
        .await?;

        let provider = match state.config.payment_provider {
            crate::config::PaymentProviderKind::Mock => "mock",
            crate::config::PaymentProviderKind::Zibal => "zibal",
        };
        loans_repo::insert_pending_payment(
            &txn,
            payments::ActiveModel {
                id: Set(Uuid::now_v7()),
                loan_id: Set(loan.id),
                provider: Set(provider.to_string()),
                provider_track_id: Set(None),
                amount_irr: Set(amount_irr),
                fund_share_percent: Set(fund_percent as i16),
                fund_share_irr: Set(fund_share_irr),
                platform_share_irr: Set(platform_share_irr),
                status: Set("pending".to_string()),
                attempt_no: Set(1),
                redirect_url: Set(None),
                paid_at: Set(None),
                failure_reason: Set(None),
                created_at: Set(now),
                updated_at: Set(now),
            },
        )
        .await?;

        let saved_request = requests_repo::save(
            &txn,
            requests_repo::mark_responded(request.clone(), "accepted", now),
        )
        .await?;
        requests_repo::expire_other_pending(&txn, book.id, request.id, now).await?;

        events::insert(
            &txn,
            loan.id,
            "request_accepted",
            Some(request.owner_id),
            serde_json::json!({ "request_id": request.id }),
        )
        .await?;

        notifications_repo::insert(
            &txn,
            request.borrower_id,
            "request_accepted",
            "درخواست شما پذیرفته شد",
            "برای تکمیل امانت، هزینه مشارکت را پرداخت کنید.",
            serde_json::json!({ "request_id": request.id, "loan_id": loan.id }),
        )
        .await?;

        Ok((loan, saved_request))
    }
    .await;

    match result {
        Ok((loan, request)) => {
            txn.commit().await?;
            Ok(AcceptedLoan { loan, request })
        }
        Err(err) => {
            txn.rollback().await.ok();
            Err(err)
        }
    }
}

pub async fn reject(
    state: &AppState,
    owner_id: Uuid,
    request_id: Uuid,
) -> AppResult<loan_requests::Model> {
    let txn = state.db.begin().await?;
    let result = async {
        let request = requests_repo::find_by_id_for_update(&txn, request_id)
            .await?
            .ok_or(AppError::RequestNotFound)?;
        if request.owner_id != owner_id {
            return Err(AppError::Forbidden);
        }
        if request.status != "pending" {
            return Err(AppError::RequestAlreadyHandled);
        }
        let now = Utc::now();
        let saved = requests_repo::save(
            &txn,
            requests_repo::mark_responded(request.clone(), "rejected", now),
        )
        .await?;
        notifications_repo::insert(
            &txn,
            request.borrower_id,
            "request_rejected",
            "درخواست شما پذیرفته نشد",
            "مالک کتاب این درخواست را رد کرد.",
            serde_json::json!({ "request_id": request.id }),
        )
        .await?;
        Ok(saved)
    }
    .await;

    match result {
        Ok(request) => {
            txn.commit().await?;
            Ok(request)
        }
        Err(err) => {
            txn.rollback().await.ok();
            Err(err)
        }
    }
}

pub struct RequestDetail {
    pub request: loan_requests::Model,
    pub conversation_id: Option<Uuid>,
    pub loan_id: Option<Uuid>,
    pub book: Option<crate::entities::books::Model>,
    pub owner: Option<users::Model>,
    pub borrower: Option<users::Model>,
}

pub async fn detail(state: &AppState, user_id: Uuid, request_id: Uuid) -> AppResult<RequestDetail> {
    let request = requests_repo::find_by_id(&state.db, request_id)
        .await?
        .ok_or(AppError::RequestNotFound)?;
    if request.owner_id != user_id && request.borrower_id != user_id {
        return Err(AppError::RequestNotFound);
    }
    let conversation = conversations_repo::find_by_request(&state.db, request.id).await?;
    let loan = loans_repo::find_by_request(&state.db, request.id).await?;
    let book = books_repo::find_by_id(&state.db, request.book_id).await?;
    let owner = users_repo::find_by_id(&state.db, request.owner_id).await?;
    let borrower = users_repo::find_by_id(&state.db, request.borrower_id).await?;
    Ok(RequestDetail {
        request,
        conversation_id: conversation.map(|conversation| conversation.id),
        loan_id: loan.map(|loan| loan.id),
        book,
        owner,
        borrower,
    })
}

pub async fn conversation_for_participant(
    state: &AppState,
    user_id: Uuid,
    conversation_id: Uuid,
) -> AppResult<(
    conversations::Model,
    loan_requests::Model,
    Option<loans::Model>,
)> {
    let conversation = conversations_repo::find_by_id(&state.db, conversation_id)
        .await?
        .ok_or(AppError::NotFound)?;
    let request = requests_repo::find_by_id(&state.db, conversation.loan_request_id)
        .await?
        .ok_or(AppError::NotFound)?;
    if request.owner_id != user_id && request.borrower_id != user_id {
        return Err(AppError::Forbidden);
    }
    let loan = loans_repo::find_by_request(&state.db, request.id).await?;
    Ok((conversation, request, loan))
}

pub fn conversation_writable(request: &loan_requests::Model, loan: Option<&loans::Model>) -> bool {
    match request.status.as_str() {
        "pending" => true,
        "accepted" => loan.is_some_and(|loan| {
            matches!(
                loan.status.as_str(),
                "awaiting_payment" | "awaiting_handover" | "active"
            )
        }),
        _ => false,
    }
}

pub async fn expire_stale(state: &AppState) -> AppResult<u32> {
    let hours = settings_repo::get_i64(&state.db, "request_expiry_hours").await?;
    let cutoff = Utc::now() - Duration::hours(hours);
    let rows = requests_repo::list_pending_before(&state.db, cutoff, 100).await?;
    let mut expired = 0;
    for row in rows {
        let txn = state.db.begin().await?;
        let result = async {
            let Some(request) = requests_repo::find_by_id_for_update(&txn, row.id).await? else {
                return Ok(false);
            };
            if request.status != "pending" {
                return Ok(false);
            }
            let now = Utc::now();
            let saved = requests_repo::save(
                &txn,
                requests_repo::mark_responded(request.clone(), "expired", now),
            )
            .await?;
            notifications_repo::insert(
                &txn,
                request.borrower_id,
                "request_expired",
                "درخواست منقضی شد",
                "پاسخ مالک کتاب در مهلت مقرر ثبت نشد.",
                serde_json::json!({ "request_id": saved.id }),
            )
            .await?;
            Ok(true)
        }
        .await;
        match result {
            Ok(true) => {
                txn.commit().await?;
                expired += 1;
            }
            Ok(false) => {
                txn.rollback().await.ok();
            }
            Err(err) => {
                txn.rollback().await.ok();
                return Err(err);
            }
        }
    }
    Ok(expired)
}
