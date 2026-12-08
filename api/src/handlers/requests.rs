use std::collections::HashMap;

use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::Json;
use chrono::{DateTime, Utc};
use serde::Serialize;
use uuid::Uuid;

use crate::entities::{book_images, books, users};
use crate::errors::{AppError, AppResult};
use crate::middleware::auth::AuthUser;
use crate::repositories::{
    books as books_repo, conversations as conversations_repo, loans as loans_repo, reference,
    requests as requests_repo, users as users_repo,
};
use crate::services::requests as requests_service;
use crate::state::AppState;

#[derive(Debug, Serialize)]
pub struct RequestBook {
    pub id: Uuid,
    pub title: String,
    pub author: String,
    pub cover_url: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct RequestUser {
    pub id: Uuid,
    pub display_name: String,
    pub avatar_url: Option<String>,
    pub city: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct RequestItem {
    pub id: Uuid,
    pub status: String,
    pub role: String,
    pub created_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
    pub responded_at: Option<DateTime<Utc>>,
    pub cancelled_at: Option<DateTime<Utc>>,
    pub book: Option<RequestBook>,
    pub counterparty: Option<RequestUser>,
    pub conversation_id: Option<Uuid>,
    pub loan_id: Option<Uuid>,
}

#[derive(Debug, Serialize)]
pub struct RequestList {
    pub data: Vec<RequestItem>,
    pub meta: PageMeta,
}

#[derive(Debug, Serialize)]
pub struct PageMeta {
    pub page: u64,
    pub limit: u64,
    pub total: u64,
    pub has_next: bool,
}

#[derive(Debug, Serialize)]
pub struct CreatedRequestView {
    pub id: Uuid,
    pub status: String,
    pub expires_at: DateTime<Utc>,
    pub book: RequestBook,
    pub conversation_id: Uuid,
}

#[derive(Debug, Serialize)]
pub struct AcceptView {
    pub loan_id: Uuid,
    pub status: String,
    pub amount_irr: i64,
    pub payment_deadline_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct StatusView {
    pub status: String,
}

pub async fn create(
    State(state): State<AppState>,
    Path(book_id): Path<String>,
    auth: AuthUser,
) -> AppResult<(StatusCode, Json<CreatedRequestView>)> {
    let book_id = book_id
        .parse::<Uuid>()
        .map_err(|_| AppError::BookNotFound)?;
    let created = requests_service::create(&state, &auth.user, book_id).await?;
    let book = books_repo::find_by_id(&state.db, created.request.book_id)
        .await?
        .ok_or(AppError::BookNotFound)?;
    let images = books_repo::images_for_book(&state.db, book.id).await?;
    Ok((
        StatusCode::CREATED,
        Json(CreatedRequestView {
            id: created.request.id,
            status: created.request.status,
            expires_at: created.request.expires_at,
            book: book_summary(&state, &book, &images),
            conversation_id: created.conversation_id,
        }),
    ))
}

pub async fn mine(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(raw): Query<HashMap<String, String>>,
) -> AppResult<Json<RequestList>> {
    list_inner(&state, auth.id(), false, raw).await
}

pub async fn incoming(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(raw): Query<HashMap<String, String>>,
) -> AppResult<Json<RequestList>> {
    list_inner(&state, auth.id(), true, raw).await
}

async fn list_inner(
    state: &AppState,
    user_id: Uuid,
    incoming: bool,
    raw: HashMap<String, String>,
) -> AppResult<Json<RequestList>> {
    let page = parse_number(raw.get("page"), 1)?;
    let limit = parse_number(raw.get("limit"), 20)?.clamp(1, 50);
    let status = raw.get("status").cloned().filter(|value| !value.is_empty());
    if let Some(status) = status.as_deref() {
        if !["pending", "accepted", "rejected", "expired", "cancelled"].contains(&status) {
            return Err(AppError::validation_field("status", "وضعیت نامعتبر است."));
        }
    }
    let (rows, total) =
        requests_repo::list_for_user(&state.db, user_id, incoming, status.as_deref(), page, limit)
            .await?;
    let request_ids = rows.iter().map(|request| request.id).collect::<Vec<_>>();
    let book_ids = rows
        .iter()
        .map(|request| request.book_id)
        .collect::<Vec<_>>();
    let counterparty_ids = rows
        .iter()
        .map(|request| {
            if incoming {
                request.borrower_id
            } else {
                request.owner_id
            }
        })
        .collect::<Vec<_>>();
    let books = books_repo::find_many_by_ids(&state.db, &book_ids).await?;
    let images = books_repo::images_for_books(&state.db, &book_ids).await?;
    let users = users_repo::find_many_by_ids(&state.db, &counterparty_ids).await?;
    let conversations = conversations_repo::find_by_requests(&state.db, &request_ids).await?;
    let loans = loans_repo::find_by_requests(&state.db, &request_ids).await?;
    let cities = reference::list_cities(&state.db).await?;

    let data = rows
        .into_iter()
        .map(|request| {
            let book = books.iter().find(|book| book.id == request.book_id);
            let counterparty_id = if incoming {
                request.borrower_id
            } else {
                request.owner_id
            };
            let counterparty = users.iter().find(|user| user.id == counterparty_id);
            let city = counterparty
                .and_then(|user| user.city_id)
                .and_then(|city_id| cities.iter().find(|city| city.id == city_id));
            RequestItem {
                id: request.id,
                status: request.status,
                role: if incoming { "owner" } else { "borrower" }.to_string(),
                created_at: request.created_at,
                expires_at: request.expires_at,
                responded_at: request.responded_at,
                cancelled_at: request.cancelled_at,
                book: book.map(|book| book_summary(state, book, &images)),
                counterparty: counterparty.map(|user| request_user(state, user, city)),
                conversation_id: conversations
                    .iter()
                    .find(|conversation| conversation.loan_request_id == request.id)
                    .map(|conversation| conversation.id),
                loan_id: loans
                    .iter()
                    .find(|loan| loan.request_id == request.id)
                    .map(|loan| loan.id),
            }
        })
        .collect();

    Ok(Json(RequestList {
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
) -> AppResult<Json<RequestItem>> {
    let request_id = id.parse::<Uuid>().map_err(|_| AppError::RequestNotFound)?;
    let detail = requests_service::detail(&state, auth.id(), request_id).await?;
    let counterparty = if detail.request.borrower_id == auth.id() {
        detail.owner.as_ref()
    } else {
        detail.borrower.as_ref()
    };
    let city = match counterparty.and_then(|user| user.city_id) {
        Some(city_id) => reference::city_by_id(&state.db, city_id).await?,
        None => None,
    };
    let images = match detail.book.as_ref() {
        Some(book) => books_repo::images_for_book(&state.db, book.id).await?,
        None => Vec::new(),
    };
    Ok(Json(RequestItem {
        id: detail.request.id,
        status: detail.request.status,
        role: if detail.request.borrower_id == auth.id() {
            "borrower"
        } else {
            "owner"
        }
        .to_string(),
        created_at: detail.request.created_at,
        expires_at: detail.request.expires_at,
        responded_at: detail.request.responded_at,
        cancelled_at: detail.request.cancelled_at,
        book: detail
            .book
            .as_ref()
            .map(|book| book_summary(&state, book, &images)),
        counterparty: counterparty.map(|user| request_user(&state, user, city.as_ref())),
        conversation_id: detail.conversation_id,
        loan_id: detail.loan_id,
    }))
}

pub async fn accept(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<Json<AcceptView>> {
    let request_id = id.parse::<Uuid>().map_err(|_| AppError::RequestNotFound)?;
    let accepted = requests_service::accept(&state, auth.id(), request_id).await?;
    Ok(Json(AcceptView {
        loan_id: accepted.loan.id,
        status: accepted.loan.status,
        amount_irr: accepted.loan.amount_irr,
        payment_deadline_at: accepted.loan.payment_deadline_at,
    }))
}

pub async fn reject(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<Json<StatusView>> {
    let request_id = id.parse::<Uuid>().map_err(|_| AppError::RequestNotFound)?;
    let request = requests_service::reject(&state, auth.id(), request_id).await?;
    Ok(Json(StatusView {
        status: request.status,
    }))
}

pub async fn cancel(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<Json<StatusView>> {
    let request_id = id.parse::<Uuid>().map_err(|_| AppError::RequestNotFound)?;
    let status = requests_service::cancel(&state, auth.id(), request_id).await?;
    Ok(Json(StatusView { status }))
}

fn book_summary(
    state: &AppState,
    book: &books::Model,
    images: &[book_images::Model],
) -> RequestBook {
    let cover = images
        .iter()
        .filter(|image| image.book_id == book.id)
        .find(|image| image.is_cover)
        .or_else(|| images.iter().find(|image| image.book_id == book.id));
    RequestBook {
        id: book.id,
        title: book.title.clone(),
        author: book.author.clone(),
        cover_url: cover.map(|image| state.storage.public_url(&image.storage_key)),
    }
}

fn request_user(
    state: &AppState,
    user: &users::Model,
    city: Option<&crate::entities::cities::Model>,
) -> RequestUser {
    RequestUser {
        id: user.id,
        display_name: user.display_name.clone().unwrap_or_default(),
        avatar_url: user
            .avatar_key
            .as_deref()
            .map(|key| state.storage.public_url(key)),
        city: city.map(|city| city.name_fa.clone()),
    }
}

fn parse_number(value: Option<&String>, default: u64) -> AppResult<u64> {
    match value {
        Some(raw) if !raw.is_empty() => raw
            .parse::<u64>()
            .map_err(|_| AppError::validation_field("page", "شماره صفحه نامعتبر است.")),
        _ => Ok(default),
    }
}
