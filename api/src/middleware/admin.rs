use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use axum_extra::extract::cookie::CookieJar;
use sea_orm::EntityTrait;
use uuid::Uuid;

use crate::entities::{admin_sessions, admin_users};
use crate::errors::{AppError, AppResult};
use crate::state::AppState;
use crate::utils::cookies;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AdminCapability {
    ViewOperations,
    ViewDisputes,
    DecideDisputes,
    ModerateContent,
    ManageUsers,
    ManageBooks,
    ForceCancelLoans,
    RecordPayout,
    ManageSettings,
    ViewLedgers,
    ViewAuditLog,
    ViewSmsLogs,
    RevealPhone,
}

pub fn role_can(role: &str, capability: AdminCapability) -> bool {
    use AdminCapability as C;
    match role {
        admin_users::ROLE_ADMIN => true,
        admin_users::ROLE_SUPPORT => matches!(
            capability,
            C::ViewOperations | C::ViewDisputes | C::ModerateContent | C::ViewSmsLogs
        ),
        admin_users::ROLE_DISPUTE_REVIEWER => matches!(
            capability,
            C::ViewOperations | C::ViewDisputes | C::DecideDisputes | C::RevealPhone
        ),
        _ => false,
    }
}

pub struct AdminUser {
    pub admin: admin_users::Model,
    pub session_id: Uuid,
}

impl AdminUser {
    pub fn require(&self, capability: AdminCapability) -> AppResult<()> {
        if role_can(&self.admin.role, capability) {
            Ok(())
        } else {
            Err(AppError::Forbidden)
        }
    }
}

#[async_trait::async_trait]
impl FromRequestParts<AppState> for AdminUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let jar = CookieJar::from_headers(&parts.headers);
        let token = cookies::admin_access_token(&jar).ok_or(AppError::Unauthorized)?;
        let claims = state.jwt.decode_admin_access(&token)?;
        let admin_id = Uuid::parse_str(&claims.sub).map_err(|_| AppError::Unauthorized)?;

        let session = admin_sessions::Entity::find_by_id(claims.sid)
            .one(&state.db)
            .await?
            .ok_or(AppError::Unauthorized)?;
        if session.admin_id != admin_id || session.revoked_at.is_some() {
            return Err(AppError::Unauthorized);
        }

        let admin = admin_users::Entity::find_by_id(admin_id)
            .one(&state.db)
            .await?
            .ok_or(AppError::Unauthorized)?;
        if !admin.is_active || admin.role != claims.arole {
            return Err(AppError::Unauthorized);
        }

        Ok(Self {
            admin,
            session_id: claims.sid,
        })
    }
}
