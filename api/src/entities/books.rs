use chrono::{DateTime, Utc};
use sea_orm::entity::prelude::*;

#[derive(Clone, Debug, PartialEq, DeriveEntityModel)]
#[sea_orm(table_name = "books")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub owner_id: Uuid,
    pub title: String,
    pub title_norm: String,
    pub author: String,
    pub author_norm: String,
    pub author_id: Uuid,
    pub translator: Option<String>,
    pub translator_norm: String,
    pub translator_id: Option<Uuid>,
    pub publisher: Option<String>,
    pub publisher_norm: String,
    pub publisher_id: Option<Uuid>,
    pub isbn: Option<String>,
    pub category_id: i16,
    pub condition: String,
    pub city_id: i16,
    pub description: Option<String>,
    pub estimated_value_irr: Option<i64>,
    pub duration_days: i16,
    pub status: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub removed_at: Option<DateTime<Utc>>,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
