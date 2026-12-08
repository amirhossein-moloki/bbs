use chrono::{DateTime, Utc};
use sea_orm::entity::prelude::*;

#[derive(Clone, Debug, PartialEq, DeriveEntityModel)]
#[sea_orm(table_name = "users")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub phone: String,
    pub display_name: Option<String>,
    pub avatar_key: Option<String>,
    pub city_id: Option<i16>,
    pub bio: Option<String>,
    pub status: String,
    pub suspended_reason: Option<String>,
    pub token_version: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub deactivated_at: Option<DateTime<Utc>>,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}

pub use ActiveModel as UserActiveModel;
pub use Column as UserColumn;
pub use Entity as UserEntity;
pub use Model as User;

pub fn status_is_active(status: &str) -> bool {
    status == "active"
}

pub fn status_is_inactive(status: &str) -> bool {
    status == "suspended" || status == "deactivated"
}
