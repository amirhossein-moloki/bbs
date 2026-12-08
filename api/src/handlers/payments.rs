use std::collections::HashMap;

use axum::extract::{Query, State};
use axum::response::Redirect;
use axum::Json;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::config::PaymentProviderKind;
use crate::errors::{AppError, AppResult};
use crate::extract::ValidatedJson;
use crate::middleware::auth::AuthUser;
use crate::services::payments;
use crate::state::AppState;

#[derive(Debug, Serialize)]
pub struct MockCompleteView {
    pub redirect_url: String,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct MockCompleteBody {
    pub payment_id: Uuid,
    pub success: bool,
}

pub async fn callback(
    State(state): State<AppState>,
    Query(raw): Query<HashMap<String, String>>,
) -> Redirect {
    let track_id = raw
        .get("trackId")
        .or_else(|| raw.get("track_id"))
        .map(String::as_str)
        .unwrap_or_default();
    let status = if track_id.is_empty() {
        "failed".to_string()
    } else {
        match payments::handle_callback(&state, track_id).await {
            Ok(result) => {
                let mut url = result_url(&state, result.status.as_str());
                if let Some(loan_id) = result.loan_id {
                    url.push_str(&format!("&loan={loan_id}"));
                }
                return Redirect::temporary(&url);
            }
            Err(err) => {
                tracing::error!(
                    request_id = %crate::utils::request_id::current(),
                    error = ?err,
                    "payment callback failed"
                );
                "failed".to_string()
            }
        }
    };
    Redirect::temporary(&result_url(&state, &status))
}

fn result_url(state: &AppState, status: &str) -> String {
    format!(
        "{}/payment/result?status={status}",
        state.config.app_url.as_str().trim_end_matches('/')
    )
}

pub async fn mock_complete(
    State(state): State<AppState>,
    auth: AuthUser,
    ValidatedJson(body): ValidatedJson<MockCompleteBody>,
) -> AppResult<Json<MockCompleteView>> {
    if !state.config.is_test_env() || state.config.payment_provider != PaymentProviderKind::Mock {
        return Err(AppError::NotFound);
    }
    let redirect_url =
        payments::mock_complete(&state, auth.id(), body.payment_id, body.success).await?;
    Ok(Json(MockCompleteView { redirect_url }))
}
