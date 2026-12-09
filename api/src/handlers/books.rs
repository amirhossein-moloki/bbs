use std::collections::HashMap;

use axum::extract::{Multipart, Path, Query, State};
use axum::http::StatusCode;
use axum::Json;
use chrono::{DateTime, Utc};
use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::entities::{book_images, books, loan_requests, users};
use crate::errors::{AppError, AppResult};
use crate::extract::ValidatedJson;
use crate::handlers::view;
use crate::middleware::auth::{AuthUser, OptionalAuth};
use crate::repositories::{
    books as books_repo, loans as loans_repo, reference, users as users_repo,
};
use crate::services::books as books_service;
use crate::state::AppState;
use crate::utils;
use crate::utils::text;

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CreateBook {
    pub title: String,
    pub author: String,
    pub translator: Option<String>,
    pub publisher: Option<String>,
    pub isbn: Option<String>,
    pub category_id: i16,
    pub condition: String,
    pub city_id: i16,
    pub description: Option<String>,
    pub estimated_value_irr: Option<i64>,
    pub duration_days: i16,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct UpdateBook {
    pub title: Option<String>,
    pub author: Option<String>,
    #[serde(default, deserialize_with = "utils::serde::double_option::deserialize")]
    pub translator: Option<Option<String>>,
    #[serde(default, deserialize_with = "utils::serde::double_option::deserialize")]
    pub publisher: Option<Option<String>>,
    #[serde(default, deserialize_with = "utils::serde::double_option::deserialize")]
    pub isbn: Option<Option<String>>,
    pub category_id: Option<i16>,
    pub condition: Option<String>,
    pub city_id: Option<i16>,
    #[serde(default, deserialize_with = "utils::serde::double_option::deserialize")]
    pub description: Option<Option<String>>,
    #[serde(default, deserialize_with = "utils::serde::double_option::deserialize")]
    pub estimated_value_irr: Option<Option<i64>>,
    pub duration_days: Option<i16>,
    pub status: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct OwnerCard {
    pub id: Uuid,
    pub display_name: String,
    pub avatar_url: Option<String>,
    pub avg_rating: Option<f64>,
    pub rating_count: i64,
}

#[derive(Debug, Serialize)]
pub struct BookCardView {
    pub id: Uuid,
    pub title: String,
    pub author: String,
    pub cover_url: Option<String>,
    pub condition: String,
    pub city: Option<CityRef>,
    pub duration_days: i16,
    pub owner: OwnerCard,
    pub availability: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct CityRef {
    pub id: i16,
    pub name_fa: String,
}

#[derive(Debug, Serialize)]
pub struct CategoryRef {
    pub id: i16,
    pub name_fa: String,
    pub slug: String,
}

#[derive(Debug, Serialize)]
pub struct OwnerDetail {
    pub id: Uuid,
    pub display_name: String,
    pub avatar_url: Option<String>,
    pub city: Option<CityRef>,
    pub joined_at: DateTime<Utc>,
    pub bio: Option<String>,
    pub stats: OwnerStats,
}

#[derive(Debug, Serialize)]
pub struct OwnerStats {
    pub completed_loans: i64,
    pub on_time_returns: i64,
    pub late_returns: i64,
    pub avg_rating: Option<f64>,
    pub rating_count: i64,
}

#[derive(Debug, Serialize)]
pub struct ImageView {
    pub id: Uuid,
    pub url: String,
    pub is_cover: bool,
    pub sort_order: i16,
}

#[derive(Debug, Serialize)]
pub struct BookDetailView {
    pub id: Uuid,
    pub owner_id: Uuid,
    pub title: String,
    pub author: String,
    pub translator: Option<String>,
    pub publisher: Option<String>,
    pub category: Option<CategoryRef>,
    pub city: Option<CityRef>,
    pub condition: String,
    pub description: Option<String>,
    pub estimated_value_irr: Option<i64>,
    pub duration_days: i16,
    pub status: String,
    pub isbn: Option<String>,
    pub availability: String,
    pub active_loan_id: Option<Uuid>,
    pub images: Vec<ImageView>,
    pub owner: OwnerDetail,
    pub is_owner: bool,
    pub my_pending_request_id: Option<Uuid>,
    pub similar: Vec<BookCardView>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct BookListView {
    pub data: Vec<BookCardView>,
    pub meta: PageMeta,
}

#[derive(Debug, Serialize)]
pub struct MyBookCardView {
    #[serde(flatten)]
    pub card: BookCardView,
    pub status: String,
}

#[derive(Debug, Serialize)]
pub struct MyBooksView {
    pub data: Vec<MyBookCardView>,
    pub meta: PageMeta,
}

#[derive(Debug, Serialize)]
pub struct PageMeta {
    pub page: u64,
    pub limit: u64,
    pub total: u64,
    pub has_next: bool,
}

pub async fn list(
    State(state): State<AppState>,
    Query(raw): Query<HashMap<String, String>>,
) -> AppResult<Json<BookListView>> {
    let filter = parse_list_query(&raw)?;
    let (rows, total) = books_repo::list(&state.db, &filter).await?;
    let data = cards(&state, rows).await?;
    Ok(Json(BookListView {
        data,
        meta: PageMeta {
            page: filter.page,
            limit: filter.limit,
            total,
            has_next: filter.page * filter.limit < total,
        },
    }))
}

pub async fn mine(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(raw): Query<HashMap<String, String>>,
) -> AppResult<Json<MyBooksView>> {
    let page = parse_number(raw.get("page"), 1)?;
    let limit = parse_number(raw.get("limit"), 50)?.clamp(1, 50);
    let status = raw.get("status").cloned().filter(|value| !value.is_empty());
    if let Some(status) = status.as_deref() {
        if !["active", "paused", "hidden", "removed"].contains(&status) {
            return Err(AppError::BookFilterInvalid);
        }
    }
    let (rows, total) =
        books_repo::list_by_owner(&state.db, auth.id(), status.as_deref(), page, limit).await?;
    let mut statuses = Vec::with_capacity(rows.len());
    for book in &rows {
        statuses.push(book.status.clone());
    }
    let cards = cards(&state, rows).await?;
    let data = cards
        .into_iter()
        .zip(statuses)
        .map(|(card, status)| MyBookCardView { card, status })
        .collect();
    Ok(Json(MyBooksView {
        data,
        meta: PageMeta {
            page,
            limit,
            total,
            has_next: page * limit < total,
        },
    }))
}

pub async fn create(
    State(state): State<AppState>,
    auth: AuthUser,
    ValidatedJson(body): ValidatedJson<CreateBook>,
) -> AppResult<(StatusCode, Json<BookDetailView>)> {
    if !view::onboarded(&auth.user) {
        return Err(AppError::ProfileIncomplete);
    }
    let book = books_service::create(
        &state,
        auth.id(),
        books_service::NewBook {
            title: body.title,
            author: body.author,
            translator: body.translator,
            publisher: body.publisher,
            isbn: body.isbn,
            category_id: body.category_id,
            condition: body.condition,
            city_id: body.city_id,
            description: body.description,
            estimated_value_irr: body.estimated_value_irr,
            duration_days: body.duration_days,
        },
    )
    .await?;
    let view = detail(&state, book, Some(&auth.user)).await?;
    Ok((StatusCode::CREATED, Json(view)))
}

pub async fn get(
    State(state): State<AppState>,
    Path(id): Path<String>,
    viewer: OptionalAuth,
) -> AppResult<Json<BookDetailView>> {
    let book_id = id.parse::<Uuid>().map_err(|_| AppError::BookNotFound)?;
    let book = books_repo::find_by_id(&state.db, book_id)
        .await?
        .ok_or(AppError::BookNotFound)?;
    let view = detail(&state, book, viewer.0.as_ref().map(|auth| &auth.user)).await?;
    Ok(Json(view))
}

pub async fn update(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
    ValidatedJson(body): ValidatedJson<UpdateBook>,
) -> AppResult<Json<BookDetailView>> {
    let book_id = id.parse::<Uuid>().map_err(|_| AppError::BookNotFound)?;
    let book = books_service::update(
        &state,
        auth.id(),
        book_id,
        books_service::BookUpdate {
            title: body.title,
            author: body.author,
            translator: body.translator,
            publisher: body.publisher,
            isbn: body.isbn,
            category_id: body.category_id,
            condition: body.condition,
            city_id: body.city_id,
            description: body.description,
            estimated_value_irr: body.estimated_value_irr,
            duration_days: body.duration_days,
            status: body.status,
        },
    )
    .await?;
    Ok(Json(detail(&state, book, Some(&auth.user)).await?))
}

pub async fn remove(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<StatusCode> {
    let book_id = id.parse::<Uuid>().map_err(|_| AppError::BookNotFound)?;
    books_service::remove(&state, auth.id(), book_id).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn upload_image(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
    mut multipart: Multipart,
) -> AppResult<(StatusCode, Json<ImageView>)> {
    let book_id = id.parse::<Uuid>().map_err(|_| AppError::BookNotFound)?;
    let mut bytes: Option<Vec<u8>> = None;
    let mut declared_mime: Option<String> = None;
    let mut is_cover = false;
    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|_| AppError::UploadFailed)?
    {
        match field.name() {
            Some("file") => {
                declared_mime = field.content_type().map(str::to_string);
                bytes = Some(
                    field
                        .bytes()
                        .await
                        .map_err(|_| AppError::UploadFailed)?
                        .to_vec(),
                );
            }
            Some("is_cover") => {
                let value = field.text().await.map_err(|_| AppError::UploadFailed)?;
                is_cover = matches!(value.trim(), "1" | "true" | "yes" | "on");
            }
            _ => {}
        }
    }
    let bytes = bytes.ok_or(AppError::BookImageInvalid)?;
    let image = books_service::add_image(
        &state,
        auth.id(),
        book_id,
        bytes,
        declared_mime.as_deref(),
        is_cover,
    )
    .await?;
    Ok((StatusCode::CREATED, Json(image_view(&state, image))))
}

pub async fn delete_image(
    State(state): State<AppState>,
    Path((id, image_id)): Path<(String, String)>,
    auth: AuthUser,
) -> AppResult<StatusCode> {
    let book_id = id.parse::<Uuid>().map_err(|_| AppError::BookNotFound)?;
    let image_id = image_id
        .parse::<Uuid>()
        .map_err(|_| AppError::BookNotFound)?;
    books_service::delete_image(&state, auth.id(), book_id, image_id).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn detail(
    state: &AppState,
    book: books::Model,
    viewer: Option<&users::Model>,
) -> AppResult<BookDetailView> {
    let images = books_repo::images_for_book(&state.db, book.id).await?;
    let owner = users_repo::find_by_id(&state.db, book.owner_id)
        .await?
        .ok_or(AppError::BookNotFound)?;
    let stats = users_repo::profile_stats(&state.db, owner.id).await?;
    let category = reference::category_by_id(&state.db, book.category_id).await?;
    let city = reference::city_by_id(&state.db, book.city_id).await?;
    let (availability, active_loan_id) = book_state(state, &book).await?;
    let is_owner = viewer.is_some_and(|user| user.id == book.owner_id);
    let my_pending_request_id = match viewer {
        Some(user) if !is_owner => pending_request_id(state, book.id, user.id).await?,
        _ => None,
    };

    let owner_city = match owner.city_id {
        Some(city_id) => reference::city_by_id(&state.db, city_id).await?,
        None => None,
    };
    let owner_view = OwnerDetail {
        id: owner.id,
        display_name: owner.display_name.clone().unwrap_or_default(),
        avatar_url: owner
            .avatar_key
            .as_deref()
            .map(|key| state.storage.public_url(key)),
        city: owner_city.map(|city| CityRef {
            id: city.id,
            name_fa: city.name_fa,
        }),
        joined_at: owner.created_at,
        bio: owner.bio.clone(),
        stats: OwnerStats {
            completed_loans: stats.completed_loans,
            on_time_returns: stats.on_time_returns,
            late_returns: stats.late_returns,
            avg_rating: stats.avg_rating,
            rating_count: stats.rating_count,
        },
    };

    let similar_rows = books_repo::similar(&state.db, book.category_id, book.id, 4).await?;
    let similar = cards(state, similar_rows).await?;

    Ok(BookDetailView {
        id: book.id,
        owner_id: book.owner_id,
        title: book.title,
        author: book.author,
        translator: book.translator,
        publisher: book.publisher,
        category: category.map(|category| CategoryRef {
            id: category.id,
            name_fa: category.name_fa,
            slug: category.slug,
        }),
        city: city.map(|city| CityRef {
            id: city.id,
            name_fa: city.name_fa,
        }),
        condition: book.condition,
        description: book.description,
        estimated_value_irr: book.estimated_value_irr,
        duration_days: book.duration_days,
        status: book.status,
        isbn: book.isbn,
        availability,
        active_loan_id,
        images: images
            .into_iter()
            .map(|image| image_view(state, image))
            .collect(),
        owner: owner_view,
        is_owner,
        my_pending_request_id,
        similar,
        created_at: book.created_at,
        updated_at: book.updated_at,
    })
}

async fn pending_request_id(
    state: &AppState,
    book_id: Uuid,
    user_id: Uuid,
) -> AppResult<Option<Uuid>> {
    let request = loan_requests::Entity::find()
        .filter(loan_requests::Column::BookId.eq(book_id))
        .filter(loan_requests::Column::BorrowerId.eq(user_id))
        .filter(loan_requests::Column::Status.eq("pending"))
        .one(&state.db)
        .await?;
    Ok(request.map(|request| request.id))
}

async fn cards(state: &AppState, rows: Vec<books::Model>) -> AppResult<Vec<BookCardView>> {
    if rows.is_empty() {
        return Ok(Vec::new());
    }
    let book_ids = rows.iter().map(|book| book.id).collect::<Vec<_>>();
    let images = books_repo::images_for_books(&state.db, &book_ids).await?;
    let owner_ids = rows.iter().map(|book| book.owner_id).collect::<Vec<_>>();
    let owners = users_repo::find_many_by_ids(&state.db, &owner_ids).await?;
    let cities = reference::list_cities(&state.db).await?;
    let mut availabilities = HashMap::new();
    for book in &rows {
        availabilities.insert(book.id, book_state(state, book).await?.0);
    }
    let mut owner_stats = HashMap::new();
    for owner_id in &owner_ids {
        if !owner_stats.contains_key(owner_id) {
            let stats = users_repo::profile_stats(&state.db, *owner_id).await?;
            owner_stats.insert(*owner_id, (stats.avg_rating, stats.rating_count));
        }
    }

    Ok(rows
        .into_iter()
        .map(|book| {
            let cover = images
                .iter()
                .filter(|image| image.book_id == book.id)
                .find(|image| image.is_cover)
                .or_else(|| images.iter().find(|image| image.book_id == book.id));
            let owner = owners.iter().find(|user| user.id == book.owner_id);
            let (avg_rating, rating_count) = owner_stats
                .get(&book.owner_id)
                .copied()
                .unwrap_or((None, 0));
            BookCardView {
                id: book.id,
                title: book.title,
                author: book.author,
                cover_url: cover.map(|image| state.storage.public_url(&image.storage_key)),
                condition: book.condition,
                city: cities
                    .iter()
                    .find(|city| city.id == book.city_id)
                    .map(|city| CityRef {
                        id: city.id,
                        name_fa: city.name_fa.clone(),
                    }),
                duration_days: book.duration_days,
                owner: OwnerCard {
                    id: book.owner_id,
                    display_name: owner
                        .and_then(|user| user.display_name.clone())
                        .unwrap_or_default(),
                    avatar_url: owner
                        .and_then(|user| user.avatar_key.as_deref())
                        .map(|key| state.storage.public_url(key)),
                    avg_rating,
                    rating_count,
                },
                availability: availabilities
                    .get(&book.id)
                    .cloned()
                    .unwrap_or_else(|| "available".to_string()),
                created_at: book.created_at,
            }
        })
        .collect())
}

fn image_view(state: &AppState, image: book_images::Model) -> ImageView {
    ImageView {
        id: image.id,
        url: state.storage.public_url(&image.storage_key),
        is_cover: image.is_cover,
        sort_order: image.sort_order,
    }
}

async fn book_state(state: &AppState, book: &books::Model) -> AppResult<(String, Option<Uuid>)> {
    if book.status == "removed" {
        return Ok(("removed".to_string(), None));
    }
    if book.status == "paused" {
        return Ok(("paused".to_string(), None));
    }
    let loan = loans_repo::nonterminal_for_book(&state.db, book.id).await?;
    let availability = match loan.as_ref().map(|loan| loan.status.as_str()) {
        Some("awaiting_payment") => "awaiting_payment",
        Some(_) => "on_loan",
        None => "available",
    };
    Ok((availability.to_string(), loan.map(|loan| loan.id)))
}

fn parse_list_query(raw: &HashMap<String, String>) -> AppResult<books_repo::BookListFilter> {
    let page = parse_number(raw.get("page"), 1)?;
    let limit = parse_number(raw.get("limit"), 20)?.clamp(1, 50);
    let category_id = raw
        .get("category_id")
        .filter(|value| !value.is_empty())
        .map(|value| {
            value
                .parse::<i16>()
                .map_err(|_| AppError::BookFilterInvalid)
        })
        .transpose()?;
    let city_id = raw
        .get("city_id")
        .filter(|value| !value.is_empty())
        .map(|value| {
            value
                .parse::<i16>()
                .map_err(|_| AppError::BookFilterInvalid)
        })
        .transpose()?;
    let condition = raw
        .get("condition")
        .cloned()
        .filter(|value| !value.is_empty());
    if let Some(condition) = condition.as_deref() {
        if !["new", "good", "fair", "damaged"].contains(&condition) {
            return Err(AppError::BookFilterInvalid);
        }
    }
    let q = raw
        .get("q")
        .map(|value| text::normalize(value))
        .filter(|value| !value.is_empty() && value.chars().count() <= 100);
    let owner_id = raw
        .get("owner_id")
        .filter(|value| !value.is_empty())
        .map(|value| {
            value
                .parse::<Uuid>()
                .map_err(|_| AppError::BookFilterInvalid)
        })
        .transpose()?;
    let availability = raw
        .get("availability")
        .cloned()
        .filter(|value| !value.is_empty());
    if let Some(availability) = availability.as_deref() {
        if !["available", "on_loan", "all"].contains(&availability) {
            return Err(AppError::BookFilterInvalid);
        }
    }
    let sort = raw.get("sort").cloned().filter(|value| !value.is_empty());
    if let Some(sort) = sort.as_deref() {
        if !["newest", "oldest", "title", "duration"].contains(&sort) {
            return Err(AppError::BookFilterInvalid);
        }
    }
    Ok(books_repo::BookListFilter {
        q,
        category_id,
        city_id,
        condition,
        owner_id,
        availability,
        sort,
        page,
        limit,
    })
}

fn parse_number(value: Option<&String>, default: u64) -> AppResult<u64> {
    match value {
        Some(raw) if !raw.is_empty() => raw.parse::<u64>().map_err(|_| AppError::BookFilterInvalid),
        _ => Ok(default),
    }
}
