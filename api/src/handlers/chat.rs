use std::collections::HashMap;

use axum::extract::ws::{Message as WsMessage, WebSocketUpgrade};
use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::{DateTime, Utc};
use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::extract::ValidatedJson;
use crate::middleware::auth::AuthUser;
use crate::services::chat::{self, MessageDto};
use crate::state::AppState;
use crate::utils::csrf;

#[derive(Debug, Serialize)]
pub struct ConversationCounterparty {
    pub id: Uuid,
    pub display_name: String,
    pub avatar_url: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct ConversationBook {
    pub id: Uuid,
    pub title: String,
}

#[derive(Debug, Serialize)]
pub struct ConversationItem {
    pub conversation_id: Uuid,
    pub request_id: Uuid,
    pub loan_id: Option<Uuid>,
    pub counterparty: ConversationCounterparty,
    pub book: ConversationBook,
    pub last_message: Option<String>,
    pub unread_count: i64,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct ConversationList {
    pub data: Vec<ConversationItem>,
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
pub struct ConversationDetailView {
    pub conversation_id: Uuid,
    pub request_id: Uuid,
    pub loan_id: Option<Uuid>,
    pub counterparty: ConversationCounterparty,
    pub book: ConversationBook,
    pub writable: bool,
    pub closed_reason: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct MessageList {
    pub data: Vec<MessageDto>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SendMessage {
    pub body: String,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ReportMessage {
    pub reason: String,
    pub note: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct ReportView {
    pub status: &'static str,
}

pub async fn list_conversations(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(raw): Query<HashMap<String, String>>,
) -> AppResult<Json<ConversationList>> {
    let page = parse_number(raw.get("page"), 1)?;
    let limit = parse_number(raw.get("limit"), 20)?.clamp(1, 50);
    let (rows, total) = chat::conversations(&state, auth.id(), page, limit).await?;
    let data = rows
        .into_iter()
        .map(|row| ConversationItem {
            conversation_id: row.conversation_id,
            request_id: row.request_id,
            loan_id: row.loan_id,
            counterparty: ConversationCounterparty {
                id: row.counterparty_id,
                display_name: row.counterparty_name,
                avatar_url: row.counterparty_avatar,
            },
            book: ConversationBook {
                id: row.book_id,
                title: row.book_title,
            },
            last_message: row.last_message,
            unread_count: 0,
            updated_at: row.updated_at,
        })
        .collect();
    Ok(Json(ConversationList {
        data,
        meta: PageMeta {
            page,
            limit,
            total,
            has_next: page * limit < total,
        },
    }))
}

pub async fn detail(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
) -> AppResult<Json<ConversationDetailView>> {
    let conversation_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let detail = chat::conversation_detail(&state, auth.id(), conversation_id).await?;
    Ok(Json(ConversationDetailView {
        conversation_id: detail.conversation_id,
        request_id: detail.request_id,
        loan_id: detail.loan_id,
        counterparty: ConversationCounterparty {
            id: detail.counterparty_id,
            display_name: detail.counterparty_name,
            avatar_url: detail.counterparty_avatar,
        },
        book: ConversationBook {
            id: detail.book_id,
            title: detail.book_title,
        },
        writable: detail.writable,
        closed_reason: None,
    }))
}

pub async fn list_messages(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
    Query(raw): Query<HashMap<String, String>>,
) -> AppResult<Json<MessageList>> {
    let conversation_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let before_id = raw
        .get("before_id")
        .filter(|value| !value.is_empty())
        .map(|value| value.parse::<Uuid>().map_err(|_| AppError::NotFound))
        .transpose()?;
    let limit = parse_number(raw.get("limit"), 50)?;
    let data = chat::messages(&state, auth.id(), conversation_id, before_id, limit).await?;
    Ok(Json(MessageList { data }))
}

pub async fn send(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
    ValidatedJson(body): ValidatedJson<SendMessage>,
) -> AppResult<(StatusCode, Json<MessageDto>)> {
    let conversation_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let message = chat::send(&state, auth.id(), conversation_id, &body.body).await?;
    Ok((StatusCode::CREATED, Json(message)))
}

pub async fn report(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
    ValidatedJson(body): ValidatedJson<ReportMessage>,
) -> AppResult<Json<ReportView>> {
    let message_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    chat::report(
        &state,
        auth.id(),
        message_id,
        &body.reason,
        body.note.as_deref(),
    )
    .await?;
    Ok(Json(ReportView { status: "reported" }))
}

pub async fn ws(
    State(state): State<AppState>,
    Path(id): Path<String>,
    auth: AuthUser,
    headers: HeaderMap,
    upgrade: WebSocketUpgrade,
) -> AppResult<Response> {
    if !csrf::origin_matches(&state, &headers) {
        return Err(AppError::CsrfRejected);
    }
    let conversation_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    chat::require_participant(&state, auth.id(), conversation_id).await?;
    let mut events = state.chat.subscribe();
    Ok(upgrade
        .on_upgrade(move |socket| async move {
            let (mut sender, mut receiver) = socket.split();
            loop {
                tokio::select! {
                    event = events.recv() => {
                        match event {
                            Ok(event) if event.data.conversation_id == conversation_id => {
                                match serde_json::to_string(&event) {
                                    Ok(payload) => {
                                        if sender.send(WsMessage::Text(payload)).await.is_err() {
                                            break;
                                        }
                                    }
                                    Err(_) => break,
                                }
                            }
                            Ok(_) => {}
                            Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => {}
                            Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
                        }
                    }
                    incoming = receiver.next() => {
                        match incoming {
                            Some(Ok(WsMessage::Text(text)))
                                if text.contains("\"ping\"") =>
                            {
                                if sender
                                    .send(WsMessage::Text("{\"type\":\"pong\"}".to_string()))
                                    .await
                                    .is_err()
                                {
                                    break;
                                }
                            }
                            Some(Ok(WsMessage::Close(_))) | None => break,
                            Some(Err(_)) => break,
                            _ => {}
                        }
                    }
                    else => break,
                }
            }
        })
        .into_response())
}

fn parse_number(value: Option<&String>, default: u64) -> AppResult<u64> {
    match value {
        Some(raw) if !raw.is_empty() => raw
            .parse::<u64>()
            .map_err(|_| AppError::validation_field("page", "شماره صفحه نامعتبر است.")),
        _ => Ok(default),
    }
}
