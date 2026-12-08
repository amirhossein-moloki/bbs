use chrono::{DateTime, Utc};
use sea_orm::entity::prelude::*;

#[derive(Clone, Debug, PartialEq, DeriveEntityModel)]
#[sea_orm(table_name = "loan_events")]
pub struct Model {
    #[sea_orm(primary_key)]
    pub id: i64,
    pub loan_id: Uuid,
    #[sea_orm(column_name = "type")]
    pub kind: String,
    pub event_key: Option<String>,
    pub actor_id: Option<Uuid>,
    pub metadata: Json,
    pub created_at: DateTime<Utc>,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
