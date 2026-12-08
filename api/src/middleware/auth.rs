use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use axum_extra::extract::cookie::CookieJar;
use sea_orm::EntityTrait;
use uuid::Uuid;

use crate::entities::{user_sessions, users};
use crate::errors::AppError;
use crate::state::AppState;
use crate::utils::cookies;

pub struct AuthUser {
    pub user: users::Model,
    pub session_id: Uuid,
}

impl AuthUser {
    pub fn id(&self) -> Uuid {
        self.user.id
    }

    pub fn is_active(&self) -> bool {
        users::status_is_active(&self.user.status)
    }
}

#[async_trait::async_trait]
impl FromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let jar = CookieJar::from_headers(&parts.headers);
        let token = cookies::user_access_token(&jar).ok_or(AppError::Unauthorized)?;
        let claims = state.jwt.decode_user_access(&token)?;
        let user_id = Uuid::parse_str(&claims.sub).map_err(|_| AppError::Unauthorized)?;

        let session = user_sessions::Entity::find_by_id(claims.sid)
            .one(&state.db)
            .await?
            .ok_or(AppError::Unauthorized)?;
        if session.user_id != user_id || session.revoked_at.is_some() {
            return Err(AppError::Unauthorized);
        }

        let user = users::Entity::find_by_id(user_id)
            .one(&state.db)
            .await?
            .ok_or(AppError::Unauthorized)?;
        if user.token_version != claims.ver {
            return Err(AppError::Unauthorized);
        }
        if users::status_is_inactive(&user.status) {
            return Err(AppError::AccountInactive);
        }

        Ok(Self {
            user,
            session_id: claims.sid,
        })
    }
}

pub struct OptionalAuth(pub Option<AuthUser>);

#[async_trait::async_trait]
impl FromRequestParts<AppState> for OptionalAuth {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        match AuthUser::from_request_parts(parts, state).await {
            Ok(auth) => Ok(Self(Some(auth))),
            Err(_) => Ok(Self(None)),
        }
    }
}
