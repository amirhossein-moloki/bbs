use chrono::{DateTime, Utc};
use sea_orm::entity::prelude::*;

#[derive(Clone, Debug, PartialEq, DeriveEntityModel)]
#[sea_orm(table_name = "admin_users")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub phone: String,
    pub name: String,
    pub role: String,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}

pub const ROLE_ADMIN: &str = "admin";
pub const ROLE_SUPPORT: &str = "support";
pub const ROLE_DISPUTE_REVIEWER: &str = "dispute_reviewer";

pub fn role_is_valid(role: &str) -> bool {
    matches!(role, ROLE_ADMIN | ROLE_SUPPORT | ROLE_DISPUTE_REVIEWER)
}
