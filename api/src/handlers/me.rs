use axum::extract::{Multipart, State};
use axum::Json;
use serde::{Deserialize, Serialize};

use crate::errors::{AppError, AppResult};
use crate::extract::ValidatedJson;
use crate::handlers::view::{self, MeView};
use crate::middleware::auth::AuthUser;
use crate::services::{media, profile};
use crate::state::AppState;

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct UpdateMe {
    pub display_name: Option<String>,
    pub city_id: Option<i16>,
    pub bio: Option<Option<String>>,
}

#[derive(Debug, Serialize)]
pub struct AvatarView {
    pub avatar_url: String,
}

pub async fn get_me(State(state): State<AppState>, auth: AuthUser) -> AppResult<Json<MeView>> {
    let snapshot = profile::snapshot(&state, auth.id()).await?;
    Ok(Json(view::me(&state, snapshot)))
}

pub async fn update_me(
    State(state): State<AppState>,
    auth: AuthUser,
    ValidatedJson(body): ValidatedJson<UpdateMe>,
) -> AppResult<Json<MeView>> {
    let bio = match body.bio {
        None => None,
        Some(None) => Some(String::new()),
        Some(Some(text)) => Some(text),
    };
    let user_id = auth.id();
    profile::update(
        &state,
        auth.user,
        profile::ProfileUpdate {
            display_name: body.display_name,
            city_id: body.city_id,
            bio,
        },
    )
    .await?;
    let snapshot = profile::snapshot(&state, user_id).await?;
    Ok(Json(view::me(&state, snapshot)))
}

pub async fn upload_avatar(
    State(state): State<AppState>,
    auth: AuthUser,
    mut multipart: Multipart,
) -> AppResult<Json<AvatarView>> {
    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|_| AppError::UploadFailed)?
    {
        if field.name() != Some("file") {
            continue;
        }
        let declared_mime = field.content_type().map(str::to_string);
        let bytes = field.bytes().await.map_err(|_| AppError::UploadFailed)?;
        let key =
            media::save_avatar(&state, auth.id(), bytes.to_vec(), declared_mime.as_deref()).await?;
        return Ok(Json(AvatarView {
            avatar_url: state.storage.public_url(&key),
        }));
    }
    Err(AppError::ProfileImageInvalid)
}
