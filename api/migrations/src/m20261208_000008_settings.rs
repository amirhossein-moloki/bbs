use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

const UP: &str = r#"
CREATE TABLE settings (
  key         TEXT PRIMARY KEY,
  value       JSONB NOT NULL,
  updated_by  UUID REFERENCES admin_users(id),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO cities (name_fa, slug) VALUES ('تهران', 'tehran')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO categories (name_fa, slug, sort_order) VALUES
  ('رمان و داستان', 'fiction', 10),
  ('ادبیات کلاسیک', 'classic', 20),
  ('روان‌شناسی', 'psychology', 30),
  ('مدیریت و کسب‌وکار', 'business', 40),
  ('فلسفه', 'philosophy', 50),
  ('تاریخ', 'history', 60),
  ('علوم اجتماعی', 'social', 70),
  ('کتاب دانشگاهی', 'academic', 80),
  ('مهندسی و علوم پایه', 'science', 90),
  ('کودک و نوجوان', 'children', 100),
  ('آموزش زبان', 'language', 110),
  ('هنر', 'art', 120),
  ('مذهبی', 'religion', 130),
  ('عمومی و تخصصی', 'general', 140)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO settings (key, value) VALUES
  ('participation_amount_irr', '200000'::jsonb),
  ('fund_share_percent', '75'::jsonb),
  ('compensation_cap_irr', '10000000'::jsonb),
  ('payment_deadline_hours', '24'::jsonb),
  ('request_expiry_hours', '48'::jsonb),
  ('active_loans_limit', '2'::jsonb),
  ('renewal_days', '15'::jsonb),
  ('renewal_max_count', '1'::jsonb),
  ('dispute_window_days', '7'::jsonb),
  ('max_book_images', '3'::jsonb),
  ('max_active_listings', '30'::jsonb),
  ('rating_window_days', '30'::jsonb)
ON CONFLICT (key) DO NOTHING;
"#;

const DOWN: &str = r#"
DROP TABLE IF EXISTS settings;
DELETE FROM categories WHERE slug IN (
  'fiction','classic','psychology','business','philosophy','history','social',
  'academic','science','children','language','art','religion','general'
);
DELETE FROM cities WHERE slug = 'tehran';
"#;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager.get_connection().execute_unprepared(UP).await?;
        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager.get_connection().execute_unprepared(DOWN).await?;
        Ok(())
    }
}
