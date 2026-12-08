use chrono::Utc;
use sea_orm::Set;
use uuid::Uuid;

use crate::entities::users;
use crate::errors::{AppError, AppResult};
use crate::providers::storage::Bucket;
use crate::repositories::users as users_repo;
use crate::state::AppState;

const JPEG: &str = "image/jpeg";
const PNG: &str = "image/png";
const WEBP: &str = "image/webp";

pub fn detected_image(bytes: &[u8]) -> Option<(&'static str, &'static str)> {
    let kind = infer::get(bytes)?;
    match kind.mime_type() {
        JPEG => Some((JPEG, "jpg")),
        PNG => Some((PNG, "png")),
        WEBP => Some((WEBP, "webp")),
        _ => None,
    }
}

pub fn validate_image(
    bytes: &[u8],
    declared_mime: Option<&str>,
    max_bytes: usize,
) -> AppResult<(&'static str, &'static str)> {
    if bytes.is_empty() || bytes.len() > max_bytes {
        return Err(AppError::ProfileImageInvalid);
    }
    if let Some(declared) = declared_mime {
        if !matches!(declared, JPEG | PNG | WEBP) {
            return Err(AppError::ProfileImageInvalid);
        }
    }
    let (mime, extension) = detected_image(bytes).ok_or(AppError::ProfileImageInvalid)?;
    if let Some(declared) = declared_mime {
        if declared != mime {
            return Err(AppError::ProfileImageInvalid);
        }
    }
    Ok((mime, extension))
}

pub async fn save_avatar(
    state: &AppState,
    user_id: Uuid,
    bytes: Vec<u8>,
    declared_mime: Option<&str>,
) -> AppResult<String> {
    let (mime, extension) = validate_image(&bytes, declared_mime, state.config.max_image_bytes)?;
    let key = format!("avatars/{}.{}", Uuid::now_v7(), extension);

    state
        .storage
        .put(Bucket::Public, &key, bytes, mime)
        .await
        .map_err(|_| AppError::UploadFailed)?;

    let Some(user) = users_repo::find_by_id(&state.db, user_id).await? else {
        state.storage.delete(Bucket::Public, &key).await.ok();
        return Err(AppError::Unauthorized);
    };
    let previous = user.avatar_key.clone();
    let mut active: users::ActiveModel = user.into();
    active.avatar_key = Set(Some(key.clone()));
    active.updated_at = Set(Utc::now());
    if users_repo::save(&state.db, active).await.is_err() {
        state.storage.delete(Bucket::Public, &key).await.ok();
        return Err(AppError::Internal);
    }

    if let Some(previous) = previous {
        if previous != key {
            state.storage.delete(Bucket::Public, &previous).await.ok();
        }
    }
    Ok(key)
}

pub fn public_url(state: &AppState, key: Option<&str>) -> Option<String> {
    key.map(|key| state.storage.public_url(key))
}
