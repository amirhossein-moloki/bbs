use std::collections::HashMap;

use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::Json;
use chrono::{DateTime, Utc};
use serde::Serialize;
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::middleware::auth::AuthUser;
use crate::services::notifications as notifications_service;
use crate::state::AppState;

#[derive(Debug, Serialize)]
pub struct NotificationView {
    pub id: Uuid,
    #[serde(rename = "type")]
    pub kind: String,
    pub title: String,
    pub body: String,
    pub data: serde_json::Value,
    pub read_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct NotificationList {
    pub data: Vec<NotificationView>,
    pub meta: PageMeta,
}

#[derive(Debug, Serialize)]
pub struct PageMeta {
    pub page: u64,
    pub limit: u64,
    pub total: u64,
    pub has_next: bool,
}

#[derive(Debug, Serialize)]
pub struct UnreadCount {
    pub count: i64,
}

pub async fn list(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(raw): Query<HashMap<String, String>>,
) -> AppResult<Json<NotificationList>> {
    let page = parse_number(raw.get("page"), 1)?;
    let limit = parse_number(raw.get("limit"), 20)?.clamp(1, 50);
    let unread_only = matches!(raw.get("unread").map(String::as_str), Some("1" | "true"));
    let (rows, total) =
        notifications_service::list(&state, auth.id(), unread_only, page, limit).await?;
    let data = rows
        .into_iter()
        .map(|row| NotificationView {
            id: row.id,
            kind: row.kind,
            title: row.title,
            body: row.body,
            data: row.data,
            read_at: row.read_at,
            created_at: row.created_at,
        })
        .collect();
    Ok(Json(NotificationList {
        data,
        meta: PageMeta {
            page,
            limit,
            total,
            has_next: page * limit < total,
        },
    }))
}

pub async fn unread_count(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<UnreadCount>> {
    Ok(Json(UnreadCount {
        count: notifications_service::unread_count(&state, auth.id()).await?,
    }))
}

pub async fn mark_read(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<StatusCode> {
    let id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    notifications_service::mark_read(&state, auth.id(), id).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn mark_all_read(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<UnreadCount>> {
    notifications_service::mark_all_read(&state, auth.id()).await?;
    Ok(Json(UnreadCount { count: 0 }))
}

fn parse_number(value: Option<&String>, default: u64) -> AppResult<u64> {
    match value {
        Some(raw) if !raw.is_empty() => raw
            .parse::<u64>()
            .map_err(|_| AppError::validation_field("page", "شماره صفحه نامعتبر است.")),
        _ => Ok(default),
    }
}
