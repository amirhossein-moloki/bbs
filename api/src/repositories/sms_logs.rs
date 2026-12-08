use chrono::Utc;
use sea_orm::{ActiveModelTrait, ConnectionTrait, Set};
use uuid::Uuid;

use crate::entities::sms_logs;
use crate::errors::AppResult;

pub struct SmsLogEntry {
    pub user_id: Option<Uuid>,
    pub phone_masked: Option<String>,
    pub template: String,
    pub status: String,
    pub provider_msg_id: Option<String>,
    pub error: Option<String>,
}

pub async fn write<C: ConnectionTrait>(conn: &C, entry: SmsLogEntry) -> AppResult<()> {
    sms_logs::ActiveModel {
        user_id: Set(entry.user_id),
        phone_masked: Set(entry.phone_masked),
        template: Set(entry.template),
        status: Set(entry.status),
        provider_msg_id: Set(entry.provider_msg_id),
        error: Set(entry.error),
        created_at: Set(Utc::now()),
        ..Default::default()
    }
    .insert(conn)
    .await?;
    Ok(())
}
