use chrono::Utc;
use sea_orm::{ConnectionTrait, Set, TransactionTrait};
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

#[derive(Debug, Default)]
pub struct BookUpdate {
    pub title: Option<String>,
    pub author: Option<String>,
    pub translator: Option<Option<String>>,
    pub publisher: Option<Option<String>>,
    pub isbn: Option<Option<String>>,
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

fn clean_optional_text(value: &Option<String>, max: usize) -> AppResult<Option<String>> {
    match value {
        None => Ok(None),
        Some(raw) => {
            let cleaned = text::display(raw);
            if cleaned.chars().count() > max {
                return Err(AppError::BookInvalid);
            }
            Ok((!cleaned.is_empty()).then_some(cleaned))
        }
    }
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

/// Accepts ISBN-10 or ISBN-13 (hyphens/spaces and Persian digits allowed) and
/// stores the normalized 13-digit form.
fn validate_isbn(value: Option<Option<String>>) -> AppResult<Option<String>> {
    let Some(raw) = value.flatten() else {
        return Ok(None);
    };
    let digits: String = raw
        .chars()
        .filter(|c| !matches!(c, '-' | ' '))
        .map(|c| {
            if ('۰'..='۹').contains(&c) {
                char::from_u32('0' as u32 + (c as u32 - '۰' as u32)).unwrap_or(c)
            } else if ('٠'..='٩').contains(&c) {
                char::from_u32('0' as u32 + (c as u32 - '٠' as u32)).unwrap_or(c)
            } else {
                c.to_ascii_uppercase()
            }
        })
        .collect();
    let isbn13 = match digits.len() {
        10 => isbn10_to_13(&digits)?,
        13 if isbn13_checksum_is_valid(digits.as_bytes()) => digits,
        _ => return Err(isbn_error()),
    };
    Ok((!isbn13.is_empty()).then_some(isbn13))
}

fn isbn_error() -> AppError {
    AppError::validation_field("isbn", "شابک واردشده معتبر نیست.")
}

fn isbn13_checksum_is_valid(digits: &[u8]) -> bool {
    if digits.iter().any(|d| !d.is_ascii_digit()) {
        return false;
    }
    let sum: u32 = digits
        .iter()
        .enumerate()
        .map(|(i, d)| {
            let v = u32::from(d - b'0');
            if i % 2 == 0 {
                v
            } else {
                3 * v
            }
        })
        .sum();
    sum % 10 == 0
}

fn isbn10_to_13(digits: &str) -> AppResult<String> {
    let bytes = digits.as_bytes();
    let core = &digits[..9];
    if core.bytes().any(|d| !d.is_ascii_digit()) {
        return Err(isbn_error());
    }
    let check = bytes[9];
    let check_value = match check {
        b'0'..=b'9' => u32::from(check - b'0'),
        b'X' => 10,
        _ => return Err(isbn_error()),
    };
    let sum: u32 = core
        .bytes()
        .enumerate()
        .map(|(i, d)| (10 - i as u32) * u32::from(d - b'0'))
        .sum();
    if (sum + check_value) % 11 != 0 {
        return Err(isbn_error());
    }
    let prefixed = format!("978{core}");
    let sum: u32 = prefixed
        .bytes()
        .enumerate()
        .map(|(i, d)| {
            let v = u32::from(d - b'0');
            if i % 2 == 0 {
                v
            } else {
                3 * v
            }
        })
        .sum();
    let check13 = (10 - sum % 10) % 10;
    Ok(format!("{prefixed}{check13}"))
}

/// Keeps the in-system catalog growing: every book write refreshes the
/// author/translator/publisher reference rows and the suggestion `works` row.
struct Bibliography<'a> {
    owner_id: Uuid,
    title: &'a str,
    title_norm: &'a str,
    author: &'a str,
    author_norm: &'a str,
    translator: Option<&'a str>,
    translator_norm: &'a str,
    publisher: Option<&'a str>,
    publisher_norm: &'a str,
    isbn: Option<&'a str>,
}

async fn sync_references(
    txn: &sea_orm::DatabaseTransaction,
    bib: Bibliography<'_>,
) -> AppResult<(Uuid, Option<Uuid>, Option<Uuid>)> {
    let owner_id = bib.owner_id;
    let author_id =
        reference::find_or_create_named(txn, "authors", bib.author, bib.author_norm, owner_id)
            .await?;
    let translator_id = match (bib.translator, bib.translator_norm) {
        (Some(name), norm) if !norm.is_empty() => {
            Some(reference::find_or_create_named(txn, "translators", name, norm, owner_id).await?)
        }
        _ => None,
    };
    let publisher_id = match (bib.publisher, bib.publisher_norm) {
        (Some(name), norm) if !norm.is_empty() => {
            Some(reference::find_or_create_named(txn, "publishers", name, norm, owner_id).await?)
        }
        _ => None,
    };

    let params: Vec<sea_orm::Value> = vec![
        bib.title.into(),
        bib.title_norm.into(),
        author_id.into(),
        translator_id.into(),
        publisher_id.into(),
        bib.isbn.map(|v| v.to_string()).into(),
        owner_id.into(),
    ];
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "INSERT INTO works (id, title, title_norm, author_id, translator_id, publisher_id, isbn, created_by) \
         SELECT gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7 \
         ON CONFLICT DO NOTHING",
        params.clone(),
    ))
    .await?;
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE works SET translator_id = COALESCE(translator_id, $4), \
                publisher_id = COALESCE(publisher_id, $5), \
                isbn = COALESCE(isbn, $6) \
         WHERE title_norm = $2 AND author_id = $3",
        params,
    ))
    .await?;
    Ok((author_id, translator_id, publisher_id))
}

pub async fn create(state: &AppState, owner_id: Uuid, input: NewBook) -> AppResult<books::Model> {
    let title = clean_text(&input.title, 200)?;
    let author = clean_text(&input.author, 120)?;
    let translator = clean_optional_text(&input.translator, 120)?;
    let publisher = clean_optional_text(&input.publisher, 120)?;
    let isbn = validate_isbn(Some(input.isbn))?;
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

    let title_norm = text::normalize(&title);
    let author_norm = text::normalize(&author);
    let translator_norm = translator
        .as_deref()
        .map(text::normalize)
        .unwrap_or_default();
    let publisher_norm = publisher
        .as_deref()
        .map(text::normalize)
        .unwrap_or_default();

    let txn = state.db.begin().await?;
    let result = async {
        let (author_id, translator_id, publisher_id) = sync_references(
            &txn,
            Bibliography {
                owner_id,
                title: &title,
                title_norm: &title_norm,
                author: &author,
                author_norm: &author_norm,
                translator: translator.as_deref(),
                translator_norm: &translator_norm,
                publisher: publisher.as_deref(),
                publisher_norm: &publisher_norm,
                isbn: isbn.as_deref(),
            },
        )
        .await?;
        let now = Utc::now();
        let book = books::ActiveModel {
            id: Set(Uuid::now_v7()),
            owner_id: Set(owner_id),
            title: Set(title.clone()),
            title_norm: Set(title_norm.clone()),
            author: Set(author.clone()),
            author_norm: Set(author_norm.clone()),
            author_id: Set(author_id),
            translator: Set(translator.clone()),
            translator_norm: Set(translator_norm.clone()),
            translator_id: Set(translator_id),
            publisher: Set(publisher.clone()),
            publisher_norm: Set(publisher_norm.clone()),
            publisher_id: Set(publisher_id),
            isbn: Set(isbn.clone()),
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
        books_repo::insert(&txn, book).await
    }
    .await;
    match result {
        Ok(book) => {
            txn.commit().await?;
            Ok(book)
        }
        Err(err) => {
            txn.rollback().await.ok();
            Err(err)
        }
    }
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
    let translator = match &input.translator {
        Some(value) => clean_optional_text(value, 120)?,
        None => book.translator.clone(),
    };
    let publisher = match &input.publisher {
        Some(value) => clean_optional_text(value, 120)?,
        None => book.publisher.clone(),
    };
    let isbn = match input.isbn {
        Some(value) => validate_isbn(Some(value))?,
        None => book.isbn.clone(),
    };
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

    let title_norm = text::normalize(&title);
    let author_norm = text::normalize(&author);
    let translator_norm = translator
        .as_deref()
        .map(text::normalize)
        .unwrap_or_default();
    let publisher_norm = publisher
        .as_deref()
        .map(text::normalize)
        .unwrap_or_default();

    let txn = state.db.begin().await?;
    let result = async {
        let (author_id, translator_id, publisher_id) = sync_references(
            &txn,
            Bibliography {
                owner_id,
                title: &title,
                title_norm: &title_norm,
                author: &author,
                author_norm: &author_norm,
                translator: translator.as_deref(),
                translator_norm: &translator_norm,
                publisher: publisher.as_deref(),
                publisher_norm: &publisher_norm,
                isbn: isbn.as_deref(),
            },
        )
        .await?;
        let mut active: books::ActiveModel = book.into();
        active.title = Set(title.clone());
        active.title_norm = Set(title_norm);
        active.author = Set(author.clone());
        active.author_norm = Set(author_norm);
        active.author_id = Set(author_id);
        active.translator = Set(translator.clone());
        active.translator_norm = Set(translator_norm);
        active.translator_id = Set(translator_id);
        active.publisher = Set(publisher.clone());
        active.publisher_norm = Set(publisher_norm);
        active.publisher_id = Set(publisher_id);
        active.isbn = Set(isbn);
        active.category_id = Set(category_id);
        active.city_id = Set(city_id);
        active.condition = Set(condition);
        active.duration_days = Set(duration_days);
        active.description = Set(description);
        active.estimated_value_irr = Set(estimated);
        active.status = Set(status);
        active.updated_at = Set(Utc::now());
        books_repo::save(&txn, active).await
    }
    .await;
    match result {
        Ok(book) => {
            txn.commit().await?;
            Ok(book)
        }
        Err(err) => {
            txn.rollback().await.ok();
            Err(err)
        }
    }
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
