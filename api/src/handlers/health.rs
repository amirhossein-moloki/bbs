use axum::extract::State;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use sea_orm::ConnectionTrait;
use serde_json::json;

use crate::state::AppState;

pub async fn healthz() -> Json<serde_json::Value> {
    Json(json!({ "status": "ok" }))
}

pub async fn readyz(State(state): State<AppState>) -> Response {
    let db_ok = state.db.execute_unprepared("SELECT 1").await.is_ok();
    let storage_ok = state.storage.health().await;
    if db_ok && storage_ok {
        (StatusCode::OK, Json(json!({ "status": "ok" }))).into_response()
    } else {
        tracing::error!(
            request_id = %crate::utils::request_id::current(),
            db_ok,
            storage_ok,
            "readiness check failed"
        );
        (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(json!({ "status": "degraded" })),
        )
            .into_response()
    }
}
