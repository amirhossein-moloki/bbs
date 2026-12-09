use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use axum_extra::extract::cookie::CookieJar;
use sea_orm::EntityTrait;
use uuid::Uuid;

use crate::entities::{admin_sessions, admin_users};
use crate::errors::{AppError, AppResult};
use crate::repositories::audit;
use crate::services::auth::ClientMeta;
use crate::state::AppState;
use crate::utils::cookies;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AdminCapability {
    ViewOperations,
    ViewDisputes,
    DecideDisputes,
    ModerateContent,
    ManageUsers,
    ManageAdmins,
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

    /// Enforce capability and record denied admin access in `admin_audit_log`.
    pub async fn require_audited(
        &self,
        state: &AppState,
        capability: AdminCapability,
        meta: &ClientMeta,
        action: &str,
    ) -> AppResult<()> {
        if let Err(err) = self.require(capability) {
            let _ = audit::write(
                &state.db,
                audit::AuditEntry {
                    actor_id: Some(self.admin.id),
                    action: "admin_denied".to_string(),
                    target_type: Some("admin_endpoint".to_string()),
                    target_id: Some(action.to_string()),
                    before_json: None,
                    after_json: None,
                    reason: None,
                    ip_hash: meta.ip_hash.clone(),
                    user_agent: meta.user_agent.clone(),
                },
            )
            .await;
            return Err(err);
        }
        Ok(())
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
