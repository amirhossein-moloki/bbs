use std::collections::HashMap;

use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::Json;
use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::entities::{book_images, books, cities, users};
use crate::errors::{AppError, AppResult};
use crate::extract::ValidatedJson;
use crate::handlers::requests::PageMeta;
use crate::middleware::auth::AuthUser;
use crate::services::codes::{self, CodePurpose};
use crate::services::loans::{self, overdue_days};
use crate::services::payments;
use crate::services::ratings;
use crate::state::AppState;

#[derive(Debug, Serialize)]
pub struct LoanBook {
    pub id: Uuid,
    pub title: String,
    pub author: String,
    pub cover_url: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct LoanCounterparty {
    pub id: Uuid,
    pub display_name: String,
    pub avatar_url: Option<String>,
    pub city: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct LoanListItem {
    pub id: Uuid,
    pub status: String,
    pub role: String,
    pub book: LoanBook,
    pub counterparty: LoanCounterparty,
    pub due_date: Option<NaiveDate>,
    pub overdue_days: Option<i64>,
    pub next_action: &'static str,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct LoanList {
    pub data: Vec<LoanListItem>,
    pub meta: PageMeta,
}

#[derive(Debug, Serialize)]
pub struct PaymentSummary {
    pub amount_irr: i64,
    pub fund_share_irr: i64,
    pub platform_share_irr: i64,
    pub status: String,
    pub deadline_at: DateTime<Utc>,
    pub paid_at: Option<DateTime<Utc>>,
    pub reference: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct LoanCode {
    pub kind: &'static str,
    pub sent: bool,
    pub sent_at: Option<DateTime<Utc>>,
    pub expires_at: Option<DateTime<Utc>>,
    pub attempts_left: i16,
    pub locked: bool,
    pub sent_to: &'static str,
    pub cooldown_ends_at: Option<DateTime<Utc>>,
    pub resends_used: i16,
}

#[derive(Debug, Serialize)]
pub struct LoanEvent {
    pub id: i64,
    #[serde(rename = "type")]
    pub kind: String,
    pub title: &'static str,
    pub actor: &'static str,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct LoanDetail {
    pub id: Uuid,
    pub status: String,
    pub role: String,
    pub book: LoanBook,
    pub counterparty: LoanCounterparty,
    pub counterparty_phone: Option<String>,
    pub my_phone_shared: bool,
    pub payment: PaymentSummary,
    pub refund_status: String,
    pub due_date: Option<NaiveDate>,
    pub overdue_days: Option<i64>,
    pub handover_at: Option<DateTime<Utc>>,
    pub returned_at: Option<DateTime<Utc>>,
    pub renewal_status: String,
    pub renewal_count: i16,
    pub can_request_renewal: bool,
    pub code: Option<LoanCode>,
    pub events: Vec<LoanEvent>,
    pub actions: Vec<&'static str>,
    pub my_rating_submitted: bool,
    pub can_rate: bool,
    pub dispute: Option<serde_json::Value>,
    pub can_create_dispute: bool,
    pub conversation_id: Option<Uuid>,
    pub next_action: &'static str,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct CodeStartView {
    pub expires_in: i64,
    pub sent_to: &'static str,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CodeConfirmBody {
    pub code: String,
}

#[derive(Debug, Serialize)]
pub struct HandoverView {
    pub status: String,
    pub due_date: Option<NaiveDate>,
}

#[derive(Debug, Serialize)]
pub struct ReturnView {
    pub status: String,
    pub returned_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CancelBody {
    pub reason: String,
    pub note: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct CancelView {
    pub status: String,
    pub refund_status: String,
}

#[derive(Debug, Serialize)]
pub struct RenewRequestView {
    pub renewal_status: &'static str,
}

#[derive(Debug, Serialize)]
pub struct RenewApproveView {
    pub due_date: NaiveDate,
}

#[derive(Debug, Serialize)]
pub struct PhoneShareView {
    pub shared: bool,
}

#[derive(Debug, Serialize)]
pub struct PaymentInitView {
    pub payment_id: Uuid,
    pub redirect_url: String,
    pub amount_irr: i64,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct RateBody {
    pub stars: i16,
    pub comment: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct RatingView {
    pub id: Uuid,
    pub loan_id: Uuid,
    pub ratee_id: Uuid,
    pub stars: i16,
    pub comment: Option<String>,
    pub created_at: DateTime<Utc>,
}

pub async fn mine(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(raw): Query<HashMap<String, String>>,
) -> AppResult<Json<LoanList>> {
    let page = parse_number(raw.get("page"), 1, "page")?;
    let limit = parse_number(raw.get("limit"), 20, "limit")?.clamp(1, 50);
    let role = raw
        .get("role")
        .map(String::as_str)
        .filter(|value| !value.is_empty());
    if let Some(role) = role {
        if !["owner", "borrower"].contains(&role) {
            return Err(AppError::validation_field("role", "نقش نامعتبر است."));
        }
    }
    let status = match raw.get("status").map(String::as_str) {
        None | Some("") | Some("all") => None,
        Some(value) => {
            if ![
                "open",
                "completed",
                "cancelled",
                "awaiting_payment",
                "awaiting_handover",
                "active",
                "expired",
            ]
            .contains(&value)
            {
                return Err(AppError::validation_field("status", "وضعیت نامعتبر است."));
            }
            Some(value)
        }
    };

    let (rows, total) = loans::list(&state, auth.id(), role, status, page, limit).await?;
    let data = rows
        .into_iter()
        .map(|row| {
            let role = if row.loan.owner_id == auth.id() {
                "owner"
            } else {
                "borrower"
            };
            LoanListItem {
                id: row.loan.id,
                status: row.loan.status.clone(),
                role: role.to_string(),
                book: loan_book(&state, &row.book, &row.images),
                counterparty: loan_counterparty(&state, &row.counterparty, row.city.as_ref()),
                due_date: row.loan.due_date,
                overdue_days: overdue_days(&row.loan),
                next_action: loans::next_action_label(
                    &row.loan,
                    role,
                    &row.renewal_status,
                    row.can_rate,
                ),
                created_at: row.loan.created_at,
            }
        })
        .collect();

    Ok(Json(LoanList {
        data,
        meta: PageMeta {
            page,
            limit,
            total,
            has_next: page * limit < total,
        },
    }))
}

pub async fn get(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<Json<LoanDetail>> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let detail = loans::detail(&state, auth.id(), loan_id).await?;
    Ok(Json(detail_view(&state, &auth, detail)))
}

pub async fn init_payment(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<Json<PaymentInitView>> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let init = payments::init(&state, &auth.user, loan_id).await?;
    Ok(Json(PaymentInitView {
        payment_id: init.payment_id,
        redirect_url: init.redirect_url,
        amount_irr: init.amount_irr,
    }))
}

pub async fn handover_start(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<Json<CodeStartView>> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let started = codes::start(&state, auth.id(), loan_id, CodePurpose::Handover).await?;
    Ok(Json(CodeStartView {
        expires_in: started.expires_in,
        sent_to: started.sent_to,
    }))
}

pub async fn handover_confirm(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
    ValidatedJson(body): ValidatedJson<CodeConfirmBody>,
) -> AppResult<Json<HandoverView>> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    validate_code(&body.code)?;
    let transition = codes::confirm(
        &state,
        auth.id(),
        loan_id,
        CodePurpose::Handover,
        &body.code,
    )
    .await?;
    Ok(Json(HandoverView {
        status: transition.loan.status,
        due_date: transition.due_date,
    }))
}

pub async fn return_start(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<Json<CodeStartView>> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let started = codes::start(&state, auth.id(), loan_id, CodePurpose::Return).await?;
    Ok(Json(CodeStartView {
        expires_in: started.expires_in,
        sent_to: started.sent_to,
    }))
}

pub async fn return_confirm(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
    ValidatedJson(body): ValidatedJson<CodeConfirmBody>,
) -> AppResult<Json<ReturnView>> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    validate_code(&body.code)?;
    let transition =
        codes::confirm(&state, auth.id(), loan_id, CodePurpose::Return, &body.code).await?;
    Ok(Json(ReturnView {
        status: transition.loan.status,
        returned_at: transition.returned_at,
    }))
}

pub async fn cancel(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
    ValidatedJson(body): ValidatedJson<CancelBody>,
) -> AppResult<Json<CancelView>> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    if !["no_show", "mutual", "other"].contains(&body.reason.as_str()) {
        return Err(AppError::validation_field(
            "reason",
            "دلیل لغو نامعتبر است.",
        ));
    }
    if body
        .note
        .as_deref()
        .is_some_and(|note| note.chars().count() > 500)
    {
        return Err(AppError::validation_field(
            "note",
            "توضیح حداکثر ۵۰۰ نویسه است.",
        ));
    }
    let outcome = loans::cancel(
        &state,
        auth.id(),
        loan_id,
        &body.reason,
        body.note.as_deref(),
    )
    .await?;
    Ok(Json(CancelView {
        status: outcome.status,
        refund_status: outcome.refund_status,
    }))
}

pub async fn renew(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<Json<RenewRequestView>> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    loans::request_renewal(&state, auth.id(), loan_id).await?;
    Ok(Json(RenewRequestView {
        renewal_status: "requested",
    }))
}

pub async fn renew_approve(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<Json<RenewApproveView>> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let due_date = loans::approve_renewal(&state, auth.id(), loan_id).await?;
    Ok(Json(RenewApproveView { due_date }))
}

pub async fn renew_reject(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<StatusCode> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    loans::reject_renewal(&state, auth.id(), loan_id).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn share_phone(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<Json<PhoneShareView>> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let shared = loans::set_phone_share(&state, auth.id(), loan_id, true).await?;
    Ok(Json(PhoneShareView { shared }))
}

pub async fn unshare_phone(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<Json<PhoneShareView>> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let shared = loans::set_phone_share(&state, auth.id(), loan_id, false).await?;
    Ok(Json(PhoneShareView { shared }))
}

pub async fn rate(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
    ValidatedJson(body): ValidatedJson<RateBody>,
) -> AppResult<(StatusCode, Json<RatingView>)> {
    let loan_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let submitted = ratings::submit(&state, auth.id(), loan_id, body.stars, body.comment).await?;
    Ok((
        StatusCode::CREATED,
        Json(RatingView {
            id: submitted.id,
            loan_id: submitted.loan_id,
            ratee_id: submitted.ratee_id,
            stars: submitted.stars,
            comment: submitted.comment,
            created_at: submitted.created_at,
        }),
    ))
}

fn detail_view(state: &AppState, auth: &AuthUser, detail: loans::LoanDetail) -> LoanDetail {
    let role = if detail.loan.owner_id == auth.id() {
        "owner"
    } else {
        "borrower"
    };
    let next_action =
        loans::next_action_label(&detail.loan, role, &detail.renewal_status, detail.can_rate);
    let actions = actions(&detail, role);
    let code = detail.code.as_ref().map(|code| LoanCode {
        kind: code.purpose,
        sent: code.sent_at.is_some(),
        sent_at: code.sent_at,
        expires_at: code.expires_at,
        attempts_left: code.attempts_left,
        locked: code.locked,
        sent_to: if code.purpose == "handover" {
            "borrower"
        } else {
            "owner"
        },
        cooldown_ends_at: code
            .sent_at
            .map(|sent_at| sent_at + chrono::Duration::seconds(120)),
        resends_used: code.resends_used,
    });
    let payment = detail.payment.as_ref();
    let payment_summary = PaymentSummary {
        amount_irr: payment.map_or(detail.loan.amount_irr, |row| row.amount_irr),
        fund_share_irr: payment.map_or(detail.loan.fund_share_irr, |row| row.fund_share_irr),
        platform_share_irr: payment
            .map_or(detail.loan.platform_share_irr, |row| row.platform_share_irr),
        status: payment
            .map(|row| row.status.clone())
            .unwrap_or_else(|| "pending".to_string()),
        deadline_at: detail.loan.payment_deadline_at,
        paid_at: payment.and_then(|row| row.paid_at),
        reference: payment.and_then(|row| row.provider_track_id.clone()),
    };
    let events = detail
        .events
        .iter()
        .map(|event| LoanEvent {
            id: event.id,
            kind: event.kind.clone(),
            title: event_title(&event.kind),
            actor: match event.actor_id {
                None => "system",
                Some(actor) if actor == auth.id() => "me",
                Some(_) => "counterparty",
            },
            created_at: event.created_at,
        })
        .collect();

    LoanDetail {
        id: detail.loan.id,
        status: detail.loan.status.clone(),
        role: role.to_string(),
        book: loan_book(state, &detail.book, &detail.images),
        counterparty: loan_counterparty(state, &detail.counterparty, detail.city.as_ref()),
        counterparty_phone: detail
            .counterparty_phone_shared
            .then(|| detail.counterparty.phone.clone()),
        my_phone_shared: detail.my_phone_shared,
        payment: payment_summary,
        refund_status: detail.refund_status,
        due_date: detail.loan.due_date,
        overdue_days: overdue_days(&detail.loan),
        handover_at: detail.loan.handover_confirmed_at,
        returned_at: detail.loan.returned_at,
        renewal_status: detail.renewal_status,
        renewal_count: detail.loan.renewal_count,
        can_request_renewal: detail.can_request_renewal,
        code,
        events,
        actions,
        my_rating_submitted: detail.my_rating_submitted,
        can_rate: detail.can_rate,
        dispute: None,
        can_create_dispute: false,
        conversation_id: detail.conversation_id,
        next_action,
        created_at: detail.loan.created_at,
    }
}

fn actions(detail: &loans::LoanDetail, role: &str) -> Vec<&'static str> {
    let mut actions = Vec::new();
    match detail.loan.status.as_str() {
        "awaiting_payment" => {
            if role == "borrower" && detail.loan.payment_deadline_at > Utc::now() {
                actions.push("pay");
            }
            actions.push("cancel");
        }
        "awaiting_handover" => {
            if role == "owner" {
                let ready = code_ready(detail);
                actions.push(if ready {
                    "confirm_handover"
                } else {
                    "start_handover"
                });
            }
            actions.push("cancel");
            actions.push("share_phone");
        }
        "active" => {
            if role == "borrower" {
                let ready = code_ready(detail);
                actions.push(if ready {
                    "confirm_return"
                } else {
                    "start_return"
                });
                if detail.can_request_renewal {
                    actions.push("renew");
                }
            }
            if role == "owner" && detail.renewal_status == "requested" {
                actions.push("renew_approve");
                actions.push("renew_reject");
            }
            actions.push("share_phone");
        }
        "completed" if detail.can_rate => actions.push("rate"),
        _ => {}
    }
    actions
}

fn code_ready(detail: &loans::LoanDetail) -> bool {
    detail.code.as_ref().is_some_and(|code| {
        code.sent_at.is_some()
            && !code.locked
            && code
                .expires_at
                .is_some_and(|expires_at| expires_at > Utc::now())
    })
}

fn loan_book(state: &AppState, book: &books::Model, images: &[book_images::Model]) -> LoanBook {
    let cover = images
        .iter()
        .filter(|image| image.book_id == book.id)
        .find(|image| image.is_cover)
        .or_else(|| images.iter().find(|image| image.book_id == book.id));
    LoanBook {
        id: book.id,
        title: book.title.clone(),
        author: book.author.clone(),
        cover_url: cover.map(|image| state.storage.public_url(&image.storage_key)),
    }
}

fn loan_counterparty(
    state: &AppState,
    user: &users::Model,
    city: Option<&cities::Model>,
) -> LoanCounterparty {
    LoanCounterparty {
        id: user.id,
        display_name: user.display_name.clone().unwrap_or_default(),
        avatar_url: user
            .avatar_key
            .as_deref()
            .map(|key| state.storage.public_url(key)),
        city: city.map(|city| city.name_fa.clone()),
    }
}

fn event_title(kind: &str) -> &'static str {
    match kind {
        "request_accepted" => "درخواست پذیرفته شد",
        "payment_succeeded" => "پرداخت مشارکت انجام شد",
        "payment_expired" => "مهلت پرداخت گذشت",
        "handover_code_sent" => "کد تحویل ارسال شد",
        "handover_confirmed" => "تحویل کتاب تأیید شد",
        "return_code_sent" => "کد بازگشت ارسال شد",
        "return_confirmed" => "بازگشت کتاب ثبت شد",
        "loan_cancelled" => "امانت لغو شد",
        "loan_expired" => "امانت منقضی شد",
        "renewal_requested" => "درخواست تمدید ثبت شد",
        "renewal_approved" => "تمدید تأیید شد",
        "renewal_rejected" => "تمدید رد شد",
        "phone_shared" => "شماره تماس به اشتراک گذاشته شد",
        "phone_share_revoked" => "اشتراک شماره تماس لغو شد",
        "refund_completed" => "بازپرداخت انجام شد",
        "reminder_due_soon" => "یادآوری تاریخ بازگشت",
        "reminder_due_today" => "یادآوری بازگشت امروز",
        "reminder_overdue_3" => "یادآوری تأخیر در بازگشت",
        "reminder_overdue_7" => "یادآوری تأخیر در بازگشت",
        _ => "رویداد امانت",
    }
}

fn validate_code(code: &str) -> AppResult<()> {
    if code.len() == 6 && code.bytes().all(|byte| byte.is_ascii_digit()) {
        Ok(())
    } else {
        Err(AppError::validation_field("code", "کد باید ۶ رقم باشد."))
    }
}

fn parse_number(value: Option<&String>, default: u64, field: &'static str) -> AppResult<u64> {
    match value {
        Some(raw) if !raw.is_empty() => raw
            .parse::<u64>()
            .map_err(|_| AppError::validation_field(field, "مقدار نامعتبر است.")),
        _ => Ok(default),
    }
}
