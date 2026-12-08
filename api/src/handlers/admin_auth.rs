use std::net::SocketAddr;

use axum::extract::{ConnectInfo, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use axum_extra::extract::cookie::CookieJar;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::extract::ValidatedJson;
use crate::handlers::auth::OtpRequestView;
use crate::handlers::client_meta;
use crate::handlers::view::{self, AdminView};
use crate::middleware::admin::AdminUser;
use crate::services::{auth, otp};
use crate::state::AppState;
use crate::utils::cookies;

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct OtpRequest {
    pub phone: String,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct OtpVerify {
    pub challenge_id: String,
    pub code: String,
}

#[derive(Debug, Serialize)]
pub struct AdminLoginView {
    pub admin: AdminView,
}

pub async fn otp_request(
    State(state): State<AppState>,
    ValidatedJson(body): ValidatedJson<OtpRequest>,
) -> AppResult<Json<OtpRequestView>> {
    let result = otp::request(&state, &body.phone).await?;
    Ok(Json(OtpRequestView {
        challenge_id: result.challenge_id,
        expires_in: result.expires_in,
        resend_after: result.resend_after,
    }))
}

pub async fn otp_verify(
    State(state): State<AppState>,
    jar: CookieJar,
    headers: HeaderMap,
    peer: Option<ConnectInfo<SocketAddr>>,
    ValidatedJson(body): ValidatedJson<OtpVerify>,
) -> AppResult<Response> {
    let challenge_id = Uuid::parse_str(body.challenge_id.trim())
        .map_err(|_| AppError::validation_field("challenge_id", "شناسه چالش نامعتبر است."))?;
    let verified = otp::verify(&state, challenge_id, body.code.trim()).await?;
    let login = auth::admin_login(
        &state,
        &verified.phone,
        &client_meta(&state, &headers, peer),
    )
    .await?;
    let jar = cookies::set_admin_tokens(
        jar,
        &state.config,
        &login.access_token,
        &login.refresh_token,
    );
    Ok((
        jar,
        Json(AdminLoginView {
            admin: view::admin(&login.admin),
        }),
    )
        .into_response())
}

pub async fn refresh(State(state): State<AppState>, jar: CookieJar) -> Response {
    let Some(token) = cookies::admin_refresh_token(&jar) else {
        return (
            cookies::clear_admin_tokens(jar, &state.config),
            AppError::Unauthorized,
        )
            .into_response();
    };
    match auth::refresh_admin(&state, &token).await {
        Ok(result) => {
            let jar = cookies::set_admin_tokens(
                jar,
                &state.config,
                &result.access_token,
                &result.refresh_token,
            );
            (
                jar,
                Json(AdminLoginView {
                    admin: view::admin(&result.admin),
                }),
            )
                .into_response()
        }
        Err(err) => (cookies::clear_admin_tokens(jar, &state.config), err).into_response(),
    }
}

pub async fn logout(State(state): State<AppState>, jar: CookieJar) -> Response {
    if let Some(token) = cookies::admin_access_token(&jar) {
        if let Ok(claims) = state.jwt.decode_admin_access(&token) {
            if let Ok(admin_id) = Uuid::parse_str(&claims.sub) {
                if auth::logout_admin(&state, claims.sid, admin_id)
                    .await
                    .is_err()
                {
                    tracing::warn!(
                        request_id = %crate::utils::request_id::current(),
                        "admin session revoke on logout failed"
                    );
                }
            }
        }
    }
    (
        cookies::clear_admin_tokens(jar, &state.config),
        StatusCode::NO_CONTENT,
    )
        .into_response()
}

pub async fn me(admin: AdminUser) -> Json<AdminView> {
    Json(view::admin(&admin.admin))
}
