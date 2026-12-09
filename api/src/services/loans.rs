use chrono::{DateTime, Duration, FixedOffset, NaiveDate, Utc};
use sea_orm::{ActiveModelTrait, Set, TransactionTrait};
use uuid::Uuid;

use crate::entities::{book_images, books, cities, loan_events, loans, payments, users};
use crate::errors::{AppError, AppResult};
use crate::repositories::{
    books as books_repo, codes as codes_repo, conversations as conversations_repo, events,
    loans as loans_repo, notifications as notifications_repo, payments as payments_repo,
    phone_shares, ratings as ratings_repo, reference, refunds as refunds_repo,
    settings as settings_repo, users as users_repo,
};
use crate::services::refunds as refunds_service;
use crate::state::AppState;

pub struct LoanTransition {
    pub loan: loans::Model,
    pub due_date: Option<chrono::NaiveDate>,
    pub returned_at: Option<chrono::DateTime<Utc>>,
}

pub struct CancelOutcome {
    pub status: String,
    pub refund_status: String,
}

pub async fn cancel(
    state: &AppState,
    user_id: Uuid,
    loan_id: Uuid,
    reason: &str,
    note: Option<&str>,
) -> AppResult<CancelOutcome> {
    let txn = state.db.begin().await?;
    let result: AppResult<(String, Option<Uuid>)> = async {
        let loan = loans_repo::find_by_id_for_update(&txn, loan_id)
            .await?
            .ok_or(AppError::NotFound)?;
        if loan.owner_id != user_id && loan.borrower_id != user_id {
            return Err(AppError::Forbidden);
        }
        if loan.handover_confirmed_at.is_some() {
            return Err(AppError::RefundAfterHandover);
        }
        if !matches!(
            loan.status.as_str(),
            "awaiting_payment" | "awaiting_handover"
        ) {
            return Err(AppError::InvalidState);
        }
        let now = Utc::now();
        let reason_text = match note {
            Some(note) if !note.trim().is_empty() => format!("{reason}: {note}"),
            _ => reason.to_string(),
        };

        let mut refund_id = None;
        if loan.status == "awaiting_handover" {
            if let Some(payment) = payments_repo::find_active_for_loan(&txn, loan.id).await? {
                if payment.status == "paid" {
                    let refund = refunds_service::create_pending(&txn, &payment, note).await?;
                    refund_id = Some(refund.id);
                }
            }
        } else {
            for payment in payments_repo::list_pending_for_loan(&txn, loan.id).await? {
                let mut cancelled: payments::ActiveModel = payment.into();
                cancelled.status = Set("cancelled".to_string());
                cancelled.failure_reason = Set(Some("loan_cancelled".to_string()));
                cancelled.updated_at = Set(now);
                cancelled.update(&txn).await?;
            }
        }

        let mut loan_active: loans::ActiveModel = loan.clone().into();
        loan_active.status = Set("cancelled".to_string());
        loan_active.cancelled_at = Set(Some(now));
        loan_active.cancel_reason = Set(Some(reason_text));
        loan_active.updated_at = Set(now);
        let saved = loan_active.update(&txn).await?;

        events::insert(
            &txn,
            loan.id,
            "loan_cancelled",
            Some(user_id),
            serde_json::json!({ "reason": reason, "refund_id": refund_id }),
        )
        .await?;

        let counterparty = if saved.owner_id == user_id {
            saved.borrower_id
        } else {
            saved.owner_id
        };
        notifications_repo::insert(
            &txn,
            counterparty,
            "loan_cancelled",
            "امانت لغو شد",
            "طرف مقابل این امانت را لغو کرد.",
            serde_json::json!({ "loan_id": saved.id }),
        )
        .await?;

        Ok((saved.status, refund_id))
    }
    .await;

    let (status, refund_id) = match result {
        Ok(value) => {
            txn.commit().await?;
            value
        }
        Err(err) => {
            txn.rollback().await.ok();
            return Err(err);
        }
    };

    let refund_status = match refund_id {
        Some(refund_id) => match refunds_service::attempt(state, refund_id).await {
            Ok(refunds_service::RefundAttempt::Completed) => "completed".to_string(),
            Ok(refunds_service::RefundAttempt::Processing) => "processing".to_string(),
            Ok(refunds_service::RefundAttempt::ManualRequired) => "manual_required".to_string(),
            Err(_) => "processing".to_string(),
        },
        None => "none".to_string(),
    };

    Ok(CancelOutcome {
        status,
        refund_status,
    })
}

pub async fn request_renewal(state: &AppState, user_id: Uuid, loan_id: Uuid) -> AppResult<()> {
    let loan = loans_repo::find_by_id(&state.db, loan_id)
        .await?
        .ok_or(AppError::NotFound)?;
    if loan.borrower_id != user_id {
        return Err(AppError::RenewForbidden);
    }
    if loan.status != "active" {
        return Err(AppError::RenewNotAllowed);
    }
    if loan.renewal_count >= 1 {
        return Err(AppError::RenewAlready);
    }
    let Some(due_date) = loan.due_date else {
        return Err(AppError::RenewNotAllowed);
    };
    let tehran = FixedOffset::east_opt(3 * 3600 + 1800).expect("valid offset");
    let today = Utc::now().with_timezone(&tehran).date_naive();
    if today > due_date + Duration::days(3) {
        return Err(AppError::RenewNotAllowed);
    }
    let latest = events::latest_kind_like(
        &state.db,
        loan_id,
        &["renewal_requested", "renewal_approved", "renewal_rejected"],
    )
    .await?;
    if latest.as_deref() == Some("renewal_requested") {
        return Err(AppError::RenewNotAllowed);
    }

    events::insert(
        &state.db,
        loan_id,
        "renewal_requested",
        Some(user_id),
        serde_json::json!({ "due_date": due_date }),
    )
    .await?;
    notifications_repo::insert(
        &state.db,
        loan.owner_id,
        "renewal_requested",
        "درخواست تمدید امانت",
        "کتاب‌دوست درخواست تمدید امانت را ثبت کرد.",
        serde_json::json!({ "loan_id": loan_id }),
    )
    .await?;
    Ok(())
}

pub async fn approve_renewal(
    state: &AppState,
    user_id: Uuid,
    loan_id: Uuid,
) -> AppResult<chrono::NaiveDate> {
    let renewal_days = settings_repo::get_i64(&state.db, "renewal_days").await?;
    let txn = state.db.begin().await?;
    let result = async {
        let loan = loans_repo::find_by_id_for_update(&txn, loan_id)
            .await?
            .ok_or(AppError::NotFound)?;
        if loan.owner_id != user_id {
            return Err(AppError::RenewForbidden);
        }
        if loan.status != "active" {
            return Err(AppError::RenewNotAllowed);
        }
        if loan.renewal_count >= 1 {
            return Err(AppError::RenewAlready);
        }
        let latest = events::latest_kind_like(
            &txn,
            loan_id,
            &["renewal_requested", "renewal_approved", "renewal_rejected"],
        )
        .await?;
        if latest.as_deref() != Some("renewal_requested") {
            return Err(AppError::RenewNotAllowed);
        }
        let due_date =
            loan.due_date.ok_or(AppError::RenewNotAllowed)? + Duration::days(renewal_days);
        let now = Utc::now();
        let mut active: loans::ActiveModel = loan.clone().into();
        active.due_date = Set(Some(due_date));
        active.renewal_count = Set(1);
        active.renewed_at = Set(Some(now));
        active.updated_at = Set(now);
        active.update(&txn).await?;
        events::insert(
            &txn,
            loan_id,
            "renewal_approved",
            Some(user_id),
            serde_json::json!({ "due_date": due_date }),
        )
        .await?;
        notifications_repo::insert(
            &txn,
            loan.borrower_id,
            "renewal_approved",
            "تمدید امانت تأیید شد",
            "تاریخ بازگشت کتاب به‌روزرسانی شد.",
            serde_json::json!({ "loan_id": loan_id, "due_date": due_date }),
        )
        .await?;
        Ok(due_date)
    }
    .await;
    match result {
        Ok(due_date) => {
            txn.commit().await?;
            Ok(due_date)
        }
        Err(err) => {
            txn.rollback().await.ok();
            Err(err)
        }
    }
}

pub async fn reject_renewal(state: &AppState, user_id: Uuid, loan_id: Uuid) -> AppResult<()> {
    let loan = loans_repo::find_by_id(&state.db, loan_id)
        .await?
        .ok_or(AppError::NotFound)?;
    if loan.owner_id != user_id {
        return Err(AppError::RenewForbidden);
    }
    if loan.status != "active" {
        return Err(AppError::RenewNotAllowed);
    }
    let latest = events::latest_kind_like(
        &state.db,
        loan_id,
        &["renewal_requested", "renewal_approved", "renewal_rejected"],
    )
    .await?;
    if latest.as_deref() != Some("renewal_requested") {
        return Err(AppError::RenewNotAllowed);
    }
    events::insert(
        &state.db,
        loan_id,
        "renewal_rejected",
        Some(user_id),
        serde_json::json!({}),
    )
    .await?;
    notifications_repo::insert(
        &state.db,
        loan.borrower_id,
        "renewal_rejected",
        "درخواست تمدید رد شد",
        "مالک کتاب با تمدید موافقت نکرد.",
        serde_json::json!({ "loan_id": loan_id }),
    )
    .await?;
    Ok(())
}

pub async fn set_phone_share(
    state: &AppState,
    user_id: Uuid,
    loan_id: Uuid,
    shared: bool,
) -> AppResult<bool> {
    let loan = loans_repo::find_by_id(&state.db, loan_id)
        .await?
        .ok_or(AppError::NotFound)?;
    if loan.owner_id != user_id && loan.borrower_id != user_id {
        return Err(AppError::NotFound);
    }
    if !matches!(
        loan.status.as_str(),
        "awaiting_payment" | "awaiting_handover" | "active" | "completed"
    ) {
        return Err(AppError::InvalidState);
    }
    if shared {
        phone_shares::share(&state.db, loan_id, user_id).await?;
        events::insert(
            &state.db,
            loan_id,
            "phone_shared",
            Some(user_id),
            serde_json::json!({}),
        )
        .await?;
    } else {
        phone_shares::revoke(&state.db, loan_id, user_id).await?;
        events::insert(
            &state.db,
            loan_id,
            "phone_share_revoked",
            Some(user_id),
            serde_json::json!({}),
        )
        .await?;
    }
    Ok(shared)
}

pub struct LoanListRow {
    pub loan: loans::Model,
    pub book: books::Model,
    pub images: Vec<book_images::Model>,
    pub counterparty: users::Model,
    pub city: Option<cities::Model>,
    pub renewal_status: String,
    pub can_rate: bool,
}

pub struct CodeSnapshot {
    pub purpose: &'static str,
    pub sent_at: Option<DateTime<Utc>>,
    pub expires_at: Option<DateTime<Utc>>,
    pub attempts_left: i16,
    pub locked: bool,
    pub resends_used: i16,
}

pub struct LoanDetail {
    pub loan: loans::Model,
    pub book: books::Model,
    pub images: Vec<book_images::Model>,
    pub counterparty: users::Model,
    pub city: Option<cities::Model>,
    pub events: Vec<loan_events::Model>,
    pub payment: Option<payments::Model>,
    pub refund_status: String,
    pub renewal_status: String,
    pub counterparty_phone_shared: bool,
    pub my_phone_shared: bool,
    pub code: Option<CodeSnapshot>,
    pub can_rate: bool,
    pub my_rating_submitted: bool,
    pub can_request_renewal: bool,
    pub conversation_id: Option<Uuid>,
}

pub async fn list(
    state: &AppState,
    user_id: Uuid,
    role: Option<&str>,
    status: Option<&str>,
    page: u64,
    limit: u64,
) -> AppResult<(Vec<LoanListRow>, u64)> {
    let statuses: Option<Vec<&str>> = match status {
        Some("open") => Some(vec!["awaiting_payment", "awaiting_handover", "active"]),
        Some("cancelled") => Some(vec!["cancelled", "expired"]),
        Some(value) => Some(vec![value]),
        None => None,
    };
    let (rows, total) =
        loans_repo::list_for_user(&state.db, user_id, role, statuses.as_deref(), page, limit)
            .await?;

    let book_ids = rows.iter().map(|loan| loan.book_id).collect::<Vec<_>>();
    let counterparty_ids = rows
        .iter()
        .map(|loan| {
            if loan.owner_id == user_id {
                loan.borrower_id
            } else {
                loan.owner_id
            }
        })
        .collect::<Vec<_>>();
    let books = books_repo::find_many_by_ids(&state.db, &book_ids).await?;
    let images = books_repo::images_for_books(&state.db, &book_ids).await?;
    let users = users_repo::find_many_by_ids(&state.db, &counterparty_ids).await?;
    let cities = reference::list_cities(&state.db).await?;

    let mut items = Vec::with_capacity(rows.len());
    for loan in rows {
        let Some(book) = books.iter().find(|book| book.id == loan.book_id).cloned() else {
            continue;
        };
        let counterparty_id = if loan.owner_id == user_id {
            loan.borrower_id
        } else {
            loan.owner_id
        };
        let Some(counterparty) = users
            .iter()
            .find(|user| user.id == counterparty_id)
            .cloned()
        else {
            continue;
        };
        let city = counterparty
            .city_id
            .and_then(|city_id| cities.iter().find(|city| city.id == city_id))
            .cloned();
        let renewal_status = renewal_status(&state.db, loan.id).await?;
        let can_rate = rating_open(state, &loan).await?
            && !ratings_repo::exists_for(&state.db, loan.id, user_id).await?;
        items.push(LoanListRow {
            images: images
                .iter()
                .filter(|image| image.book_id == loan.book_id)
                .cloned()
                .collect(),
            loan,
            book,
            counterparty,
            city,
            renewal_status,
            can_rate,
        });
    }

    Ok((items, total))
}

pub async fn detail(state: &AppState, user_id: Uuid, loan_id: Uuid) -> AppResult<LoanDetail> {
    let loan = loans_repo::find_by_id(&state.db, loan_id)
        .await?
        .filter(|loan| loan.owner_id == user_id || loan.borrower_id == user_id)
        .ok_or(AppError::NotFound)?;
    let book = books_repo::find_by_id(&state.db, loan.book_id)
        .await?
        .ok_or(AppError::BookNotFound)?;
    let images = books_repo::images_for_book(&state.db, book.id).await?;
    let counterparty_id = if loan.owner_id == user_id {
        loan.borrower_id
    } else {
        loan.owner_id
    };
    let counterparty = users_repo::find_by_id(&state.db, counterparty_id)
        .await?
        .ok_or(AppError::NotFound)?;
    let city = match counterparty.city_id {
        Some(city_id) => reference::city_by_id(&state.db, city_id).await?,
        None => None,
    };
    let events = events::list_for_loan(&state.db, loan.id).await?;

    let payments = payments_repo::find_for_loan(&state.db, loan.id).await?;
    let refund_status = match payments
        .iter()
        .find(|payment| matches!(payment.status.as_str(), "paid" | "refunded"))
    {
        Some(payment) => match refunds_repo::find_by_payment(&state.db, payment.id).await? {
            Some(refund) => match refund.status.as_str() {
                "pending" | "processing" => "processing".to_string(),
                "completed" => "refunded".to_string(),
                other => other.to_string(),
            },
            None => "none".to_string(),
        },
        None => "none".to_string(),
    };
    let renewal_status = renewal_status(&state.db, loan.id).await?;
    let counterparty_phone_shared =
        phone_shares::is_shared(&state.db, loan.id, counterparty_id).await?;
    let my_phone_shared = phone_shares::is_shared(&state.db, loan.id, user_id).await?;
    let code = code_snapshot(state, &loan).await?;
    let my_rating_submitted = ratings_repo::exists_for(&state.db, loan.id, user_id).await?;
    let can_rate = rating_open(state, &loan).await? && !my_rating_submitted;
    let can_request_renewal = can_request_renewal(&loan, &renewal_status);
    let conversation_id = conversations_repo::find_by_request(&state.db, loan.request_id)
        .await?
        .map(|conversation| conversation.id);

    Ok(LoanDetail {
        loan,
        book,
        images,
        counterparty,
        city,
        events,
        payment: payments.into_iter().next(),
        refund_status,
        renewal_status,
        counterparty_phone_shared,
        my_phone_shared,
        code,
        can_rate,
        my_rating_submitted,
        can_request_renewal,
        conversation_id,
    })
}

async fn renewal_status(conn: &impl sea_orm::ConnectionTrait, loan_id: Uuid) -> AppResult<String> {
    Ok(events::latest_kind_like(
        conn,
        loan_id,
        &["renewal_requested", "renewal_approved", "renewal_rejected"],
    )
    .await?
    .map(|kind| kind.trim_start_matches("renewal_").to_string())
    .unwrap_or_else(|| "none".to_string()))
}

async fn rating_open(state: &AppState, loan: &loans::Model) -> AppResult<bool> {
    if loan.status != "completed" {
        return Ok(false);
    }
    let Some(returned_at) = loan.returned_at else {
        return Ok(false);
    };
    let window = settings_repo::get_i64(&state.db, "rating_window_days").await?;
    Ok(returned_at + Duration::days(window) >= Utc::now())
}

fn can_request_renewal(loan: &loans::Model, renewal_status: &str) -> bool {
    if loan.status != "active" || loan.renewal_count >= 1 || renewal_status == "requested" {
        return false;
    }
    let Some(due_date) = loan.due_date else {
        return false;
    };
    tehran_today() <= due_date + Duration::days(3)
}

async fn code_snapshot(state: &AppState, loan: &loans::Model) -> AppResult<Option<CodeSnapshot>> {
    let purpose = match loan.status.as_str() {
        "awaiting_handover" => "handover",
        "active" => "return",
        _ => return Ok(None),
    };
    let max_attempts = state.config.code_max_attempts;
    let Some(row) = codes_repo::latest_for_purpose(&state.db, loan.id, purpose).await? else {
        return Ok(Some(CodeSnapshot {
            purpose,
            sent_at: None,
            expires_at: None,
            attempts_left: max_attempts,
            locked: false,
            resends_used: 0,
        }));
    };
    let now = Utc::now();
    let expired = row.expires_at <= now;
    let active = row.consumed_at.is_none() && !expired && row.attempts < row.max_attempts;
    let window_start = now - Duration::hours(1);
    let sent_last_hour = codes_repo::count_since(&state.db, loan.id, purpose, window_start).await?;
    let resends_used = (sent_last_hour as i64 - 1).max(0) as i16;
    Ok(Some(CodeSnapshot {
        purpose,
        sent_at: active.then_some(row.created_at),
        expires_at: active.then_some(row.expires_at),
        attempts_left: (row.max_attempts - row.attempts).max(0),
        locked: !active,
        resends_used,
    }))
}

pub fn tehran_today() -> NaiveDate {
    let tehran = FixedOffset::east_opt(3 * 3600 + 1800).expect("valid offset");
    Utc::now().with_timezone(&tehran).date_naive()
}

pub fn overdue_days(loan: &loans::Model) -> Option<i64> {
    let due_date = loan.due_date?;
    let tehran = FixedOffset::east_opt(3 * 3600 + 1800).expect("valid offset");
    let end = match loan.returned_at {
        Some(returned_at) => returned_at.with_timezone(&tehran).date_naive(),
        None => tehran_today(),
    };
    let days = (end - due_date).num_days();
    if days > 0 {
        Some(days)
    } else {
        None
    }
}

pub fn next_action_label(
    loan: &loans::Model,
    role: &str,
    renewal_status: &str,
    can_rate: bool,
) -> &'static str {
    match loan.status.as_str() {
        "awaiting_payment" => {
            if role == "borrower" {
                "پرداخت هزینهٔ مشارکت"
            } else {
                "در انتظار پرداخت امانت‌گیرنده"
            }
        }
        "awaiting_handover" => {
            if role == "owner" {
                "تأیید تحویل با کد"
            } else {
                "در انتظار تحویل کتاب"
            }
        }
        "active" => {
            if role == "owner" {
                if renewal_status == "requested" {
                    "تمدید در انتظار تأیید شما"
                } else {
                    "کتاب در امانت است"
                }
            } else if overdue_days(loan).is_some() {
                "بازگرداندن کتاب (تأخیر)"
            } else {
                "بازگرداندن کتاب"
            }
        }
        "completed" => {
            if can_rate {
                "ثبت امتیاز"
            } else {
                "تکمیل‌شده"
            }
        }
        "cancelled" => "لغوشده",
        _ => "منقضی‌شده",
    }
}

/// Expires `awaiting_payment` loans whose deadline passed and that have no checkout
/// session in flight. Any pending payment is cancelled in the same transaction.
pub async fn expire_unpaid(state: &AppState) -> AppResult<u32> {
    let due = loans_repo::list_awaiting_payment_before(&state.db, Utc::now(), 100).await?;
    let mut expired = 0;
    for stale in due {
        let txn = state.db.begin().await?;
        let result = async {
            let Some(loan) = loans_repo::find_by_id_for_update(&txn, stale.id).await? else {
                return Ok(false);
            };
            if loan.status != "awaiting_payment" || loan.payment_deadline_at > Utc::now() {
                return Ok(false);
            }
            if !payments_repo::list_pending_for_loan(&txn, loan.id)
                .await?
                .is_empty()
            {
                return Ok(false);
            }
            let now = Utc::now();
            let mut active: loans::ActiveModel = loan.clone().into();
            active.status = Set("expired".to_string());
            active.updated_at = Set(now);
            active.update(&txn).await?;
            events::insert(
                &txn,
                loan.id,
                "loan_expired",
                None,
                serde_json::json!({ "reason": "payment_deadline" }),
            )
            .await?;
            notifications_repo::insert(
                &txn,
                loan.owner_id,
                "loan_expired",
                "امانت منقضی شد",
                "مهلت پرداخت هزینهٔ مشارکت گذشت و امانت لغو شد.",
                serde_json::json!({ "loan_id": loan.id }),
            )
            .await?;
            notifications_repo::insert(
                &txn,
                loan.borrower_id,
                "loan_expired",
                "مهلت پرداخت گذشت",
                "مهلت پرداخت هزینهٔ مشارکت به پایان رسید.",
                serde_json::json!({ "loan_id": loan.id }),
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
