use chrono::Utc;
use sea_orm::{ActiveModelTrait, ConnectionTrait, Set};
use serde_json::Value;
use uuid::Uuid;

use crate::entities::admin_audit_log;
use crate::errors::AppResult;

pub struct AuditEntry {
    pub actor_id: Option<Uuid>,
    pub action: String,
    pub target_type: Option<String>,
    pub target_id: Option<String>,
    pub before_json: Option<Value>,
    pub after_json: Option<Value>,
    pub reason: Option<String>,
    pub ip_hash: Option<String>,
    pub user_agent: Option<String>,
}

pub async fn write<C: ConnectionTrait>(conn: &C, entry: AuditEntry) -> AppResult<()> {
    admin_audit_log::ActiveModel {
        actor_id: Set(entry.actor_id),
        action: Set(entry.action),
        target_type: Set(entry.target_type),
        target_id: Set(entry.target_id),
        before_json: Set(entry.before_json),
        after_json: Set(entry.after_json),
        reason: Set(entry.reason),
        ip_hash: Set(entry.ip_hash),
        user_agent: Set(entry.user_agent),
        created_at: Set(Utc::now()),
        ..Default::default()
    }
    .insert(conn)
    .await?;
    Ok(())
}
