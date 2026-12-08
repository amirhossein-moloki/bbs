use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

const UP: &str = r#"
CREATE TABLE books (
  id                   UUID PRIMARY KEY,
  owner_id             UUID NOT NULL REFERENCES users(id),
  title                VARCHAR(200) NOT NULL,
  title_norm           TEXT NOT NULL,
  author               VARCHAR(120) NOT NULL,
  author_norm          TEXT NOT NULL,
  category_id          SMALLINT NOT NULL REFERENCES categories(id),
  condition            TEXT NOT NULL CHECK (condition IN ('new','good','fair','damaged')),
  city_id              SMALLINT NOT NULL REFERENCES cities(id),
  description          VARCHAR(1000),
  estimated_value_irr  BIGINT CHECK (estimated_value_irr BETWEEN 1000 AND 500000000),
  duration_days        SMALLINT NOT NULL CHECK (duration_days IN (15,30)),
  status               TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','removed')),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  removed_at           TIMESTAMPTZ
);
CREATE INDEX books_browse_idx ON books(status, city_id, created_at DESC);
CREATE INDEX books_owner_idx ON books(owner_id);
CREATE INDEX books_title_trgm ON books USING gin (title_norm gin_trgm_ops);
CREATE INDEX books_author_trgm ON books USING gin (author_norm gin_trgm_ops);

CREATE TABLE book_images (
  id           UUID PRIMARY KEY,
  book_id      UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  storage_key  TEXT NOT NULL UNIQUE,
  is_cover     BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order   SMALLINT NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX book_images_one_cover ON book_images(book_id) WHERE is_cover;
CREATE INDEX book_images_book_idx ON book_images(book_id, sort_order);
"#;

const DOWN: &str = r#"
DROP TABLE IF EXISTS book_images;
DROP TABLE IF EXISTS books;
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
