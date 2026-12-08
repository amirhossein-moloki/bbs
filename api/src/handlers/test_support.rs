use axum::extract::{Query, State};
use axum::http::HeaderMap;
use axum::Json;
use serde::{Deserialize, Serialize};

use crate::errors::{AppError, AppResult};
use crate::state::AppState;
use crate::utils::{hmac, phone};

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct LastCodeQuery {
    pub phone: String,
}

#[derive(Debug, Serialize)]
pub struct LastCodeView {
    pub code: String,
}

pub async fn last_code(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<LastCodeQuery>,
) -> AppResult<Json<LastCodeView>> {
    if !state.config.is_test_env() {
        return Err(AppError::NotFound);
    }
    let Some(expected) = state.config.test_secret.as_deref() else {
        return Err(AppError::NotFound);
    };
    let provided = headers
        .get("x-test-secret")
        .and_then(|value| value.to_str().ok())
        .unwrap_or_default();
    if !hmac::secure_eq(provided, expected) {
        return Err(AppError::NotFound);
    }
    let normalized = phone::normalize(&query.phone).ok_or(AppError::AuthInvalidPhone)?;
    let code = state
        .sms
        .last_code_for_test(&normalized)
        .ok_or(AppError::NotFound)?;
    Ok(Json(LastCodeView { code }))
}
