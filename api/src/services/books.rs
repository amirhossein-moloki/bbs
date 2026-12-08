use chrono::Utc;
use sea_orm::{Set, TransactionTrait};
use uuid::Uuid;

use crate::entities::{book_images, books};
use crate::errors::{AppError, AppResult};
use crate::providers::storage::Bucket;
use crate::repositories::{books as books_repo, reference, settings as settings_repo};
use crate::services::media;
use crate::state::AppState;
use crate::utils::text;

const CONDITIONS: [&str; 4] = ["new", "good", "fair", "damaged"];

#[derive(Debug)]
pub struct NewBook {
    pub title: String,
    pub author: String,
    pub category_id: i16,
    pub condition: String,
    pub city_id: i16,
    pub description: Option<String>,
    pub estimated_value_irr: Option<i64>,
    pub duration_days: i16,
}

#[derive(Debug, Default)]
pub struct BookUpdate {
    pub title: Option<String>,
    pub author: Option<String>,
    pub category_id: Option<i16>,
    pub condition: Option<String>,
    pub city_id: Option<i16>,
    pub description: Option<Option<String>>,
    pub estimated_value_irr: Option<Option<i64>>,
    pub duration_days: Option<i16>,
    pub status: Option<String>,
}

fn clean_text(value: &str, max: usize) -> AppResult<String> {
    let cleaned = text::display(value);
    if cleaned.is_empty() || cleaned.chars().count() > max {
        return Err(AppError::BookInvalid);
    }
    Ok(cleaned)
}

async fn validate_taxonomy(state: &AppState, category_id: i16, city_id: i16) -> AppResult<()> {
    let category = reference::category_by_id(&state.db, category_id).await?;
    if category.is_none_or(|c| !c.is_active) {
        return Err(AppError::BookInvalid);
    }
    let city = reference::city_by_id(&state.db, city_id).await?;
    if city.is_none_or(|c| !c.is_active) {
        return Err(AppError::BookInvalid);
    }
    Ok(())
}

fn validate_condition(value: &str) -> AppResult<String> {
    if CONDITIONS.contains(&value) {
        Ok(value.to_string())
    } else {
        Err(AppError::BookInvalid)
    }
}

fn validate_duration(value: i16) -> AppResult<i16> {
    if matches!(value, 15 | 30) {
        Ok(value)
    } else {
        Err(AppError::BookInvalid)
    }
}

fn validate_value(value: Option<i64>) -> AppResult<Option<i64>> {
    match value {
        Some(amount) if !(1_000..=500_000_000).contains(&amount) => Err(AppError::BookInvalid),
        other => Ok(other),
    }
}

pub async fn create(state: &AppState, owner_id: Uuid, input: NewBook) -> AppResult<books::Model> {
    let title = clean_text(&input.title, 200)?;
    let author = clean_text(&input.author, 120)?;
    let condition = validate_condition(&input.condition)?;
    let duration_days = validate_duration(input.duration_days)?;
    let estimated = validate_value(input.estimated_value_irr)?;
    let description = match input.description {
        Some(raw) => {
            let cleaned = raw.trim().to_string();
            if cleaned.chars().count() > 1000 {
                return Err(AppError::BookInvalid);
            }
            (!cleaned.is_empty()).then_some(cleaned)
        }
        None => None,
    };
    validate_taxonomy(state, input.category_id, input.city_id).await?;

    let max_listings = settings_repo::get_i64(&state.db, "max_active_listings").await?;
    let active = books_repo::count_active_by_owner(&state.db, owner_id).await?;
    if active >= max_listings as u64 {
        return Err(AppError::BookLimit);
    }

    let now = Utc::now();
    let book = books::ActiveModel {
        id: Set(Uuid::now_v7()),
        owner_id: Set(owner_id),
        title: Set(title.clone()),
        title_norm: Set(text::normalize(&title)),
        author: Set(author.clone()),
        author_norm: Set(text::normalize(&author)),
        category_id: Set(input.category_id),
        condition: Set(condition),
        city_id: Set(input.city_id),
        description: Set(description),
        estimated_value_irr: Set(estimated),
        duration_days: Set(duration_days),
        status: Set("active".to_string()),
        created_at: Set(now),
        updated_at: Set(now),
        removed_at: Set(None),
    };
    books_repo::insert(&state.db, book).await
}

pub async fn update(
    state: &AppState,
    owner_id: Uuid,
    book_id: Uuid,
    input: BookUpdate,
) -> AppResult<books::Model> {
    let book = books_repo::find_by_id(&state.db, book_id)
        .await?
        .ok_or(AppError::BookNotFound)?;
    if book.owner_id != owner_id {
        return Err(AppError::Forbidden);
    }
    if book.status == "removed" {
        return Err(AppError::BookNotFound);
    }
    if books_repo::has_nonterminal_loan(&state.db, book_id).await? {
        return Err(AppError::BookOnLoan);
    }

    let mut title = book.title.clone();
    let mut author = book.author.clone();
    if let Some(raw) = input.title {
        title = clean_text(&raw, 200)?;
    }
    if let Some(raw) = input.author {
        author = clean_text(&raw, 120)?;
    }
    let category_id = input.category_id.unwrap_or(book.category_id);
    let city_id = input.city_id.unwrap_or(book.city_id);
    validate_taxonomy(state, category_id, city_id).await?;
    let condition = match input.condition {
        Some(value) => validate_condition(&value)?,
        None => book.condition.clone(),
    };
    let duration_days = match input.duration_days {
        Some(value) => validate_duration(value)?,
        None => book.duration_days,
    };
    let description = match input.description {
        Some(None) => None,
        Some(Some(raw)) => {
            let cleaned = raw.trim().to_string();
            if cleaned.chars().count() > 1000 {
                return Err(AppError::BookInvalid);
            }
            (!cleaned.is_empty()).then_some(cleaned)
        }
        None => book.description.clone(),
    };
    let estimated = match input.estimated_value_irr {
        Some(value) => validate_value(value)?,
        None => book.estimated_value_irr,
    };
    let status = match input.status.as_deref() {
        Some("active") => "active".to_string(),
        Some("paused") => "paused".to_string(),
        Some(_) => return Err(AppError::BookInvalid),
        None => book.status.clone(),
    };

    let mut active: books::ActiveModel = book.into();
    active.title = Set(title.clone());
    active.title_norm = Set(text::normalize(&title));
    active.author = Set(author.clone());
    active.author_norm = Set(text::normalize(&author));
    active.category_id = Set(category_id);
    active.city_id = Set(city_id);
    active.condition = Set(condition);
    active.duration_days = Set(duration_days);
    active.description = Set(description);
    active.estimated_value_irr = Set(estimated);
    active.status = Set(status);
    active.updated_at = Set(Utc::now());
    books_repo::save(&state.db, active).await
}

pub async fn remove(state: &AppState, owner_id: Uuid, book_id: Uuid) -> AppResult<()> {
    let book = books_repo::find_by_id(&state.db, book_id)
        .await?
        .ok_or(AppError::BookNotFound)?;
    if book.owner_id != owner_id {
        return Err(AppError::Forbidden);
    }
    if book.status == "removed" {
        return Err(AppError::BookNotFound);
    }
    if books_repo::has_nonterminal_loan(&state.db, book_id).await? {
        return Err(AppError::BookOnLoan);
    }
    let mut active: books::ActiveModel = book.into();
    active.status = Set("removed".to_string());
    active.removed_at = Set(Some(Utc::now()));
    active.updated_at = Set(Utc::now());
    books_repo::save(&state.db, active).await?;
    Ok(())
}

pub async fn add_image(
    state: &AppState,
    owner_id: Uuid,
    book_id: Uuid,
    bytes: Vec<u8>,
    declared_mime: Option<&str>,
    is_cover: bool,
) -> AppResult<book_images::Model> {
    let book = books_repo::find_by_id(&state.db, book_id)
        .await?
        .ok_or(AppError::BookNotFound)?;
    if book.owner_id != owner_id {
        return Err(AppError::Forbidden);
    }
    if book.status == "removed" {
        return Err(AppError::BookNotFound);
    }

    let max_images = settings_repo::get_i64(&state.db, "max_book_images")
        .await
        .unwrap_or(3)
        .clamp(1, 10) as u64;
    let count = books_repo::count_images(&state.db, book_id).await?;
    if count >= max_images {
        return Err(AppError::BookImageLimit);
    }

    let (mime, extension) =
        media::validate_image(&bytes, declared_mime, state.config.max_image_bytes)
            .map_err(|_| AppError::BookImageInvalid)?;
    let key = format!("books/{book_id}/{}.{extension}", Uuid::now_v7());
    state
        .storage
        .put(Bucket::Public, &key, bytes, mime)
        .await
        .map_err(|_| AppError::UploadFailed)?;

    let txn = state.db.begin().await?;
    let result = async {
        if is_cover || count == 0 {
            books_repo::clear_cover(&txn, book_id).await?;
        }
        let sort_order = books_repo::next_sort_order(&txn, book_id).await?;
        books_repo::insert_image(
            &txn,
            book_images::ActiveModel {
                id: Set(Uuid::now_v7()),
                book_id: Set(book_id),
                storage_key: Set(key.clone()),
                is_cover: Set(is_cover || count == 0),
                sort_order: Set(sort_order),
                created_at: Set(Utc::now()),
            },
        )
        .await
    }
    .await;
    match result {
        Ok(image) => {
            txn.commit().await?;
            Ok(image)
        }
        Err(err) => {
            txn.rollback().await.ok();
            state.storage.delete(Bucket::Public, &key).await.ok();
            Err(err)
        }
    }
}

pub async fn delete_image(
    state: &AppState,
    owner_id: Uuid,
    book_id: Uuid,
    image_id: Uuid,
) -> AppResult<()> {
    let book = books_repo::find_by_id(&state.db, book_id)
        .await?
        .ok_or(AppError::BookNotFound)?;
    if book.owner_id != owner_id {
        return Err(AppError::Forbidden);
    }
    let image = books_repo::find_image(&state.db, book_id, image_id)
        .await?
        .ok_or(AppError::BookNotFound)?;
    if books_repo::count_images(&state.db, book_id).await? <= 1 {
        return Err(AppError::BookInvalid);
    }

    let txn = state.db.begin().await?;
    let result = async {
        books_repo::delete_image(&txn, image.clone()).await?;
        if image.is_cover {
            books_repo::promote_first_image(&txn, book_id).await?;
        }
        Ok::<(), AppError>(())
    }
    .await;
    match result {
        Ok(()) => {
            txn.commit().await?;
            state
                .storage
                .delete(Bucket::Public, &image.storage_key)
                .await
                .ok();
            Ok(())
        }
        Err(err) => {
            txn.rollback().await.ok();
            Err(err)
        }
    }
}
