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
use crate::handlers::view::{self, MeView};
use crate::handlers::{client_meta, view::onboarded};
use crate::services::{auth, otp, profile};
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
pub struct OtpRequestView {
    pub challenge_id: Uuid,
    pub expires_in: i64,
    pub resend_after: i64,
}

#[derive(Debug, Serialize)]
pub struct VerifyView {
    pub user: MeView,
    pub onboarded: bool,
}

#[derive(Debug, Serialize)]
pub struct RefreshView {
    pub user: MeView,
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
    let login = auth::login(
        &state,
        &verified.phone,
        &client_meta(&state, &headers, peer),
    )
    .await?;
    let snapshot = profile::snapshot(&state, login.user.id).await?;
    let jar = cookies::set_user_tokens(
        jar,
        &state.config,
        &login.access_token,
        &login.refresh_token,
    );
    Ok((
        jar,
        Json(VerifyView {
            user: view::me(&state, snapshot),
            onboarded: onboarded(&login.user),
        }),
    )
        .into_response())
}

pub async fn refresh(State(state): State<AppState>, jar: CookieJar) -> Response {
    let Some(token) = cookies::user_refresh_token(&jar) else {
        return (
            cookies::clear_user_tokens(jar, &state.config),
            AppError::Unauthorized,
        )
            .into_response();
    };
    match auth::refresh_user(&state, &token).await {
        Ok(result) => {
            let jar = cookies::set_user_tokens(
                jar,
                &state.config,
                &result.access_token,
                &result.refresh_token,
            );
            match profile::snapshot(&state, result.user.id).await {
                Ok(snapshot) => (
                    jar,
                    Json(RefreshView {
                        user: view::me(&state, snapshot),
                    }),
                )
                    .into_response(),
                Err(err) => (cookies::clear_user_tokens(jar, &state.config), err).into_response(),
            }
        }
        Err(err) => (cookies::clear_user_tokens(jar, &state.config), err).into_response(),
    }
}

pub async fn logout(State(state): State<AppState>, jar: CookieJar) -> Response {
    if let Some(token) = cookies::user_access_token(&jar) {
        if let Ok(claims) = state.jwt.decode_user_access(&token) {
            if let Ok(user_id) = Uuid::parse_str(&claims.sub) {
                if auth::logout_user(&state, claims.sid, user_id)
                    .await
                    .is_err()
                {
                    tracing::warn!(
                        request_id = %crate::utils::request_id::current(),
                        "session revoke on logout failed"
                    );
                }
            }
        }
    }
    (
        cookies::clear_user_tokens(jar, &state.config),
        StatusCode::NO_CONTENT,
    )
        .into_response()
}
