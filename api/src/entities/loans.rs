use chrono::{DateTime, NaiveDate, Utc};
use sea_orm::entity::prelude::*;

#[derive(Clone, Debug, PartialEq, DeriveEntityModel)]
#[sea_orm(table_name = "loans")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub request_id: Uuid,
    pub book_id: Uuid,
    pub owner_id: Uuid,
    pub borrower_id: Uuid,
    pub status: String,
    pub duration_days: i16,
    pub amount_irr: i64,
    pub fund_share_percent: i16,
    pub fund_share_irr: i64,
    pub platform_share_irr: i64,
    pub payment_deadline_at: DateTime<Utc>,
    pub handover_confirmed_at: Option<DateTime<Utc>>,
    pub due_date: Option<NaiveDate>,
    pub returned_at: Option<DateTime<Utc>>,
    pub renewal_count: i16,
    pub renewed_at: Option<DateTime<Utc>>,
    pub cancelled_at: Option<DateTime<Utc>>,
    pub cancel_reason: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
