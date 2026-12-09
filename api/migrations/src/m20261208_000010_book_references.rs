use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

const UP: &str = r#"
CREATE TABLE authors (
  id          UUID PRIMARY KEY,
  name        VARCHAR(120) NOT NULL,
  name_norm   TEXT NOT NULL UNIQUE,
  created_by  UUID REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE translators (
  id          UUID PRIMARY KEY,
  name        VARCHAR(120) NOT NULL,
  name_norm   TEXT NOT NULL UNIQUE,
  created_by  UUID REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE publishers (
  id          UUID PRIMARY KEY,
  name        VARCHAR(120) NOT NULL,
  name_norm   TEXT NOT NULL UNIQUE,
  created_by  UUID REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE works (
  id             UUID PRIMARY KEY,
  title          VARCHAR(200) NOT NULL,
  title_norm     TEXT NOT NULL,
  author_id      UUID NOT NULL REFERENCES authors(id),
  translator_id  UUID REFERENCES translators(id),
  publisher_id   UUID REFERENCES publishers(id),
  isbn           VARCHAR(13) UNIQUE,
  created_by     UUID REFERENCES users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX works_title_author_unique ON works(title_norm, author_id);
CREATE INDEX works_title_trgm ON works USING gin (title_norm gin_trgm_ops);

ALTER TABLE books ADD COLUMN author_id UUID REFERENCES authors(id);
ALTER TABLE books ADD COLUMN translator_id UUID REFERENCES translators(id);
ALTER TABLE books ADD COLUMN publisher_id UUID REFERENCES publishers(id);
ALTER TABLE books ADD COLUMN isbn VARCHAR(13);

INSERT INTO authors (id, name, name_norm)
SELECT gen_random_uuid(), name, name_norm FROM (
  SELECT DISTINCT ON (author_norm) author AS name, author_norm AS name_norm
  FROM books WHERE author <> ''
) t;

INSERT INTO translators (id, name, name_norm)
SELECT gen_random_uuid(), name, name_norm FROM (
  SELECT DISTINCT ON (translator_norm) translator AS name, translator_norm AS name_norm
  FROM books WHERE translator_norm <> ''
) t;

INSERT INTO publishers (id, name, name_norm)
SELECT gen_random_uuid(), name, name_norm FROM (
  SELECT DISTINCT ON (publisher_norm) publisher AS name, publisher_norm AS name_norm
  FROM books WHERE publisher_norm <> ''
) t;

UPDATE books SET author_id = authors.id FROM authors WHERE books.author_norm = authors.name_norm;
UPDATE books SET translator_id = translators.id FROM translators WHERE books.translator_norm = translators.name_norm;
UPDATE books SET publisher_id = publishers.id FROM publishers WHERE books.publisher_norm = publishers.name_norm;

ALTER TABLE books ALTER COLUMN author_id SET NOT NULL;
CREATE INDEX books_author_idx ON books(author_id);
CREATE INDEX books_translator_idx ON books(translator_id);
CREATE INDEX books_publisher_idx ON books(publisher_id);

INSERT INTO works (id, title, title_norm, author_id, translator_id, publisher_id, isbn, created_by)
SELECT gen_random_uuid(), title, title_norm, author_id,
       (array_agg(translator_id) FILTER (WHERE translator_id IS NOT NULL))[1],
       (array_agg(publisher_id) FILTER (WHERE publisher_id IS NOT NULL))[1],
       (array_agg(isbn) FILTER (WHERE isbn IS NOT NULL))[1],
       NULL
FROM books
GROUP BY title, title_norm, author_id
ON CONFLICT DO NOTHING;
"#;

const DOWN: &str = r#"
DROP INDEX IF EXISTS books_publisher_idx;
DROP INDEX IF EXISTS books_translator_idx;
DROP INDEX IF EXISTS books_author_idx;
ALTER TABLE books DROP COLUMN IF EXISTS isbn;
ALTER TABLE books DROP COLUMN IF EXISTS publisher_id;
ALTER TABLE books DROP COLUMN IF EXISTS translator_id;
ALTER TABLE books DROP COLUMN IF EXISTS author_id;
DROP TABLE IF EXISTS works;
DROP TABLE IF EXISTS publishers;
DROP TABLE IF EXISTS translators;
DROP TABLE IF EXISTS authors;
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
