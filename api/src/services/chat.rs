use chrono::{DateTime, Utc};
use sea_orm::Set;
use serde::Serialize;
use uuid::Uuid;

use crate::entities::messages;
use crate::errors::{AppError, AppResult};
use crate::repositories::{
    books as books_repo, conversations as conversations_repo, users as users_repo,
};
use crate::services::requests;
use crate::state::AppState;

#[derive(Clone, Debug, Serialize)]
pub struct MessageDto {
    pub id: Uuid,
    pub conversation_id: Uuid,
    pub sender_id: Uuid,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub body: Option<String>,
    pub hidden: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Clone, Debug, Serialize)]
pub struct ChatEvent {
    #[serde(rename = "type")]
    pub kind: String,
    pub data: MessageDto,
}

pub struct ConversationSummary {
    pub conversation_id: Uuid,
    pub request_id: Uuid,
    pub loan_id: Option<Uuid>,
    pub counterparty_id: Uuid,
    pub counterparty_name: String,
    pub counterparty_avatar: Option<String>,
    pub book_id: Uuid,
    pub book_title: String,
    pub last_message: Option<String>,
    pub updated_at: DateTime<Utc>,
}

pub struct ConversationDetail {
    pub conversation_id: Uuid,
    pub request_id: Uuid,
    pub loan_id: Option<Uuid>,
    pub counterparty_id: Uuid,
    pub counterparty_name: String,
    pub counterparty_avatar: Option<String>,
    pub book_id: Uuid,
    pub book_title: String,
    pub writable: bool,
}

pub async fn conversation_detail(
    state: &AppState,
    user_id: Uuid,
    conversation_id: Uuid,
) -> AppResult<ConversationDetail> {
    let (conversation, request, loan) =
        requests::conversation_for_participant(state, user_id, conversation_id).await?;
    let counterparty_id = if request.owner_id == user_id {
        request.borrower_id
    } else {
        request.owner_id
    };
    let counterparty = users_repo::find_by_id(&state.db, counterparty_id)
        .await?
        .ok_or(AppError::NotFound)?;
    let book = books_repo::find_by_id(&state.db, request.book_id)
        .await?
        .ok_or(AppError::NotFound)?;
    Ok(ConversationDetail {
        conversation_id: conversation.id,
        request_id: request.id,
        loan_id: loan.as_ref().map(|loan| loan.id),
        counterparty_id: counterparty.id,
        counterparty_name: counterparty.display_name.clone().unwrap_or_default(),
        counterparty_avatar: counterparty
            .avatar_key
            .as_deref()
            .map(|key| state.storage.public_url(key)),
        book_id: book.id,
        book_title: book.title,
        writable: requests::conversation_writable(&request, loan.as_ref()),
    })
}

pub async fn conversations(
    state: &AppState,
    user_id: Uuid,
    page: u64,
    limit: u64,
) -> AppResult<(Vec<ConversationSummary>, u64)> {
    let (rows, total) =
        conversations_repo::list_conversations(&state.db, user_id, page, limit).await?;
    let counterparty_ids = rows
        .iter()
        .map(|row| row.counterparty_id)
        .collect::<Vec<_>>();
    let book_ids = rows.iter().map(|row| row.book_id).collect::<Vec<_>>();
    let users = users_repo::find_many_by_ids(&state.db, &counterparty_ids).await?;
    let books = books_repo::find_many_by_ids(&state.db, &book_ids).await?;

    let data = rows
        .into_iter()
        .map(|row| {
            let counterparty = users.iter().find(|user| user.id == row.counterparty_id);
            let book = books.iter().find(|book| book.id == row.book_id);
            ConversationSummary {
                conversation_id: row.conversation_id,
                request_id: row.request_id,
                loan_id: row.loan_id,
                counterparty_id: row.counterparty_id,
                counterparty_name: counterparty
                    .and_then(|user| user.display_name.clone())
                    .unwrap_or_else(|| "کاربر".to_string()),
                counterparty_avatar: counterparty
                    .and_then(|user| user.avatar_key.as_deref())
                    .map(|key| state.storage.public_url(key)),
                book_id: row.book_id,
                book_title: book.map(|book| book.title.clone()).unwrap_or_default(),
                last_message: row.last_message,
                updated_at: row.updated_at,
            }
        })
        .collect();
    Ok((data, total))
}

pub async fn messages(
    state: &AppState,
    user_id: Uuid,
    conversation_id: Uuid,
    before_id: Option<Uuid>,
    limit: u64,
) -> AppResult<Vec<MessageDto>> {
    requests::conversation_for_participant(state, user_id, conversation_id).await?;
    let mut rows = conversations_repo::list_messages(
        &state.db,
        conversation_id,
        before_id,
        limit.clamp(1, 50),
    )
    .await?;
    rows.reverse();
    Ok(rows.into_iter().map(message_dto).collect())
}

pub async fn send(
    state: &AppState,
    user_id: Uuid,
    conversation_id: Uuid,
    raw_body: &str,
) -> AppResult<MessageDto> {
    let (_, request, loan) =
        requests::conversation_for_participant(state, user_id, conversation_id).await?;
    if !requests::conversation_writable(&request, loan.as_ref()) {
        return Err(AppError::Conflict);
    }
    let body = raw_body.trim();
    let length = body.chars().count();
    if !(1..=2000).contains(&length) {
        return Err(AppError::validation_field(
            "body",
            "متن پیام باید بین ۱ تا ۲۰۰۰ کاراکتر باشد.",
        ));
    }
    let now = Utc::now();
    let row = conversations_repo::insert_message(
        &state.db,
        messages::ActiveModel {
            id: Set(Uuid::now_v7()),
            conversation_id: Set(conversation_id),
            sender_id: Set(user_id),
            body: Set(body.to_string()),
            is_hidden: Set(false),
            hidden_reason: Set(None),
            reported_at: Set(None),
            created_at: Set(now),
        },
    )
    .await?;
    let dto = message_dto(row);
    let _ = state.chat.send(ChatEvent {
        kind: "message.created".to_string(),
        data: dto.clone(),
    });
    Ok(dto)
}

pub async fn report(
    state: &AppState,
    user_id: Uuid,
    message_id: Uuid,
    reason: &str,
    _note: Option<&str>,
) -> AppResult<()> {
    if !matches!(reason, "abuse" | "spam" | "other") {
        return Err(AppError::validation_field(
            "reason",
            "دلیل گزارش نامعتبر است.",
        ));
    }
    let message = conversations_repo::find_message(&state.db, message_id)
        .await?
        .ok_or(AppError::NotFound)?;
    requests::conversation_for_participant(state, user_id, message.conversation_id).await?;
    conversations_repo::report_message(&state.db, message).await?;
    Ok(())
}

pub async fn require_participant(
    state: &AppState,
    user_id: Uuid,
    conversation_id: Uuid,
) -> AppResult<()> {
    requests::conversation_for_participant(state, user_id, conversation_id).await?;
    Ok(())
}

fn message_dto(row: messages::Model) -> MessageDto {
    MessageDto {
        id: row.id,
        conversation_id: row.conversation_id,
        sender_id: row.sender_id,
        body: (!row.is_hidden).then_some(row.body),
        hidden: row.is_hidden,
        created_at: row.created_at,
    }
}
