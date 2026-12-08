use chrono::Utc;
use sea_orm::TransactionTrait;
use uuid::Uuid;

use crate::entities::{admin_users, users};
use crate::errors::{AppError, AppResult};
use crate::repositories::{admins, audit, sessions, users as users_repo};
use crate::services::jwt::refresh_hash;
use crate::state::AppState;
use crate::utils::hmac;

#[derive(Debug, Clone, Default)]
pub struct ClientMeta {
    pub user_agent: Option<String>,
    pub ip_hash: Option<String>,
}

pub struct LoginResult {
    pub user: users::Model,
    pub access_token: String,
    pub refresh_token: String,
}

pub struct RefreshResult {
    pub user: users::Model,
    pub access_token: String,
    pub refresh_token: String,
}

pub async fn login(state: &AppState, phone: &str, meta: &ClientMeta) -> AppResult<LoginResult> {
    let txn = state.db.begin().await?;
    users_repo::create_if_absent(&txn, Uuid::now_v7(), phone).await?;
    let user = users_repo::find_by_phone(&txn, phone)
        .await?
        .ok_or(AppError::Internal)?;
    if users::status_is_inactive(&user.status) {
        txn.rollback().await.ok();
        return Err(AppError::AccountInactive);
    }

    let session_id = Uuid::now_v7();
    let (access_token, refresh_token) =
        state
            .jwt
            .issue_user_tokens(user.id, session_id, user.token_version)?;
    sessions::insert(
        &txn,
        sessions::NewUserSession {
            id: session_id,
            user_id: user.id,
            refresh_hash: refresh_hash(&refresh_token),
            user_agent: meta.user_agent.clone(),
            ip_hash: meta.ip_hash.clone(),
        },
    )
    .await?;

    let active = sessions::active_ids(&txn, user.id).await?;
    if active.len() > 10 {
        for id in active.into_iter().skip(10) {
            if let Some(session) = sessions::find_by_id(&txn, id).await? {
                sessions::revoke(&txn, session, "session_limit", Utc::now()).await?;
            }
        }
    }

    txn.commit().await?;
    Ok(LoginResult {
        user,
        access_token,
        refresh_token,
    })
}

pub async fn refresh_user(state: &AppState, token: &str) -> AppResult<RefreshResult> {
    let claims = state.jwt.decode_user_refresh(token)?;
    let user_id = Uuid::parse_str(&claims.sub).map_err(|_| AppError::Unauthorized)?;

    let txn = state.db.begin().await?;
    let Some(session) = sessions::find_by_id_for_update(&txn, claims.sid).await? else {
        txn.rollback().await.ok();
        return Err(AppError::Unauthorized);
    };
    if session.user_id != user_id || session.revoked_at.is_some() {
        txn.rollback().await.ok();
        return Err(AppError::Unauthorized);
    }
    if !hmac::secure_eq(&refresh_hash(token), &session.refresh_hash) {
        sessions::revoke(&txn, session, "refresh_reuse", Utc::now()).await?;
        txn.commit().await?;
        return Err(AppError::Unauthorized);
    }

    let Some(user) = users_repo::find_by_id(&txn, user_id).await? else {
        txn.rollback().await.ok();
        return Err(AppError::Unauthorized);
    };
    if users::status_is_inactive(&user.status) {
        sessions::revoke(&txn, session, "inactive_account", Utc::now()).await?;
        txn.commit().await?;
        return Err(AppError::AccountInactive);
    }

    let (access_token, refresh_token) =
        state
            .jwt
            .issue_user_tokens(user.id, session.id, user.token_version)?;
    sessions::rotate(
        &txn,
        session.clone(),
        refresh_hash(&refresh_token),
        session.refresh_counter + 1,
    )
    .await?;
    txn.commit().await?;

    Ok(RefreshResult {
        user,
        access_token,
        refresh_token,
    })
}

pub async fn logout_user(state: &AppState, session_id: Uuid, user_id: Uuid) -> AppResult<()> {
    if let Some(session) = sessions::find_by_id(&state.db, session_id).await? {
        if session.user_id == user_id && session.revoked_at.is_none() {
            sessions::revoke(&state.db, session, "logout", Utc::now()).await?;
        }
    }
    Ok(())
}

pub struct AdminLoginResult {
    pub admin: admin_users::Model,
    pub access_token: String,
    pub refresh_token: String,
}

pub async fn admin_login(
    state: &AppState,
    phone: &str,
    meta: &ClientMeta,
) -> AppResult<AdminLoginResult> {
    let admin = admins::find_by_phone(&state.db, phone).await?;
    let admin = match admin {
        Some(admin) if admin.is_active => admin,
        _ => {
            let target_id = hmac::hmac_hex(&state.config.jwt_secret, phone);
            audit::write(
                &state.db,
                audit::AuditEntry {
                    actor_id: None,
                    action: "admin_login_failed".to_string(),
                    target_type: Some("admin_login".to_string()),
                    target_id: Some(target_id),
                    before_json: None,
                    after_json: None,
                    reason: None,
                    ip_hash: meta.ip_hash.clone(),
                    user_agent: meta.user_agent.clone(),
                },
            )
            .await?;
            return Err(AppError::AdminAccessDenied);
        }
    };

    let session_id = Uuid::now_v7();
    let (access_token, refresh_token) =
        state
            .jwt
            .issue_admin_tokens(admin.id, session_id, &admin.role)?;
    sessions::insert_admin(
        &state.db,
        sessions::NewAdminSession {
            id: session_id,
            admin_id: admin.id,
            refresh_hash: refresh_hash(&refresh_token),
        },
    )
    .await?;

    audit::write(
        &state.db,
        audit::AuditEntry {
            actor_id: Some(admin.id),
            action: "admin_login".to_string(),
            target_type: Some("admin".to_string()),
            target_id: Some(admin.id.to_string()),
            before_json: None,
            after_json: None,
            reason: None,
            ip_hash: meta.ip_hash.clone(),
            user_agent: meta.user_agent.clone(),
        },
    )
    .await?;

    Ok(AdminLoginResult {
        admin,
        access_token,
        refresh_token,
    })
}

pub async fn refresh_admin(state: &AppState, token: &str) -> AppResult<AdminLoginResult> {
    let claims = state.jwt.decode_admin_refresh(token)?;
    let admin_id = Uuid::parse_str(&claims.sub).map_err(|_| AppError::Unauthorized)?;

    let txn = state.db.begin().await?;
    let Some(session) = sessions::find_admin_by_id_for_update(&txn, claims.sid).await? else {
        txn.rollback().await.ok();
        return Err(AppError::Unauthorized);
    };
    if session.admin_id != admin_id || session.revoked_at.is_some() {
        txn.rollback().await.ok();
        return Err(AppError::Unauthorized);
    }
    if !hmac::secure_eq(&refresh_hash(token), &session.refresh_hash) {
        sessions::revoke_admin(&txn, session, Utc::now()).await?;
        txn.commit().await?;
        return Err(AppError::Unauthorized);
    }

    let Some(admin) = admins::find_by_id(&txn, admin_id).await? else {
        txn.rollback().await.ok();
        return Err(AppError::Unauthorized);
    };
    if !admin.is_active || admin.role != claims.arole {
        sessions::revoke_admin(&txn, session, Utc::now()).await?;
        txn.commit().await?;
        return Err(AppError::Unauthorized);
    }

    let (access_token, refresh_token) =
        state
            .jwt
            .issue_admin_tokens(admin.id, session.id, &admin.role)?;
    sessions::rotate_admin(
        &txn,
        session.clone(),
        refresh_hash(&refresh_token),
        session.refresh_counter + 1,
    )
    .await?;
    txn.commit().await?;

    Ok(AdminLoginResult {
        admin,
        access_token,
        refresh_token,
    })
}

pub async fn logout_admin(state: &AppState, session_id: Uuid, admin_id: Uuid) -> AppResult<()> {
    if let Some(session) = sessions::find_admin_by_id(&state.db, session_id).await? {
        if session.admin_id == admin_id && session.revoked_at.is_none() {
            sessions::revoke_admin(&state.db, session, Utc::now()).await?;
        }
    }
    Ok(())
}
