use chrono::Utc;
use uuid::Uuid;

use crate::entities::notifications;
use crate::errors::AppResult;
use crate::repositories::notifications as notifications_repo;
use crate::state::AppState;

pub async fn list(
    state: &AppState,
    user_id: Uuid,
    unread_only: bool,
    page: u64,
    limit: u64,
) -> AppResult<(Vec<notifications::Model>, u64)> {
    notifications_repo::list(&state.db, user_id, unread_only, page, limit).await
}

pub async fn unread_count(state: &AppState, user_id: Uuid) -> AppResult<i64> {
    notifications_repo::unread_count(&state.db, user_id).await
}

pub async fn mark_read(state: &AppState, user_id: Uuid, id: Uuid) -> AppResult<()> {
    notifications_repo::mark_read(&state.db, user_id, id, Utc::now()).await?;
    Ok(())
}

pub async fn mark_all_read(state: &AppState, user_id: Uuid) -> AppResult<u64> {
    notifications_repo::mark_all_read(&state.db, user_id, Utc::now()).await
}
