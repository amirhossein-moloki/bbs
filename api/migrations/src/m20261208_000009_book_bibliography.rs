use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

const UP: &str = r#"
ALTER TABLE books ADD COLUMN translator VARCHAR(120);
ALTER TABLE books ADD COLUMN publisher VARCHAR(120);
ALTER TABLE books ADD COLUMN translator_norm TEXT NOT NULL DEFAULT '';
ALTER TABLE books ADD COLUMN publisher_norm TEXT NOT NULL DEFAULT '';
CREATE INDEX books_translator_trgm ON books USING gin (translator_norm gin_trgm_ops);
CREATE INDEX books_publisher_trgm ON books USING gin (publisher_norm gin_trgm_ops);
"#;

const DOWN: &str = r#"
DROP INDEX IF EXISTS books_publisher_trgm;
DROP INDEX IF EXISTS books_translator_trgm;
ALTER TABLE books DROP COLUMN IF EXISTS publisher_norm;
ALTER TABLE books DROP COLUMN IF EXISTS translator_norm;
ALTER TABLE books DROP COLUMN IF EXISTS publisher;
ALTER TABLE books DROP COLUMN IF EXISTS translator;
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
