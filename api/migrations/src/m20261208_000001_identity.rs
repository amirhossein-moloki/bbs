use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

const UP: &str = r#"
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE cities (
  id          SMALLSERIAL PRIMARY KEY,
  name_fa     TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE categories (
  id          SMALLSERIAL PRIMARY KEY,
  name_fa     TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order  SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE users (
  id                UUID PRIMARY KEY,
  phone             VARCHAR(11) NOT NULL UNIQUE,
  display_name      VARCHAR(40),
  avatar_key        TEXT,
  city_id           SMALLINT REFERENCES cities(id),
  bio               VARCHAR(200),
  status            TEXT NOT NULL DEFAULT 'pending_profile'
                    CHECK (status IN ('pending_profile','active','suspended','deactivated')),
  suspended_reason  TEXT,
  token_version     INTEGER NOT NULL DEFAULT 1,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deactivated_at    TIMESTAMPTZ,
  CONSTRAINT users_active_profile CHECK (
    status <> 'active' OR (display_name IS NOT NULL AND city_id IS NOT NULL)
  )
);
CREATE INDEX users_status_idx ON users(status);
CREATE INDEX users_city_idx ON users(city_id);

CREATE TABLE user_sessions (
  id               UUID PRIMARY KEY,
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_hash     TEXT NOT NULL,
  refresh_counter  INTEGER NOT NULL DEFAULT 0,
  user_agent       TEXT,
  ip_hash          TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at     TIMESTAMPTZ,
  revoked_at       TIMESTAMPTZ,
  revoked_reason   TEXT
);
CREATE INDEX user_sessions_user_active_idx ON user_sessions(user_id) WHERE revoked_at IS NULL;

CREATE TABLE otp_challenges (
  id            UUID PRIMARY KEY,
  phone         VARCHAR(11) NOT NULL,
  purpose       TEXT NOT NULL DEFAULT 'login',
  code_hash     TEXT NOT NULL,
  attempts      SMALLINT NOT NULL DEFAULT 0,
  max_attempts  SMALLINT NOT NULL DEFAULT 5,
  send_count    SMALLINT NOT NULL DEFAULT 1,
  expires_at    TIMESTAMPTZ NOT NULL,
  consumed_at   TIMESTAMPTZ,
  last_sent_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX otp_phone_created_idx ON otp_challenges(phone, created_at DESC);

CREATE TABLE admin_users (
  id          UUID PRIMARY KEY,
  phone       VARCHAR(11) NOT NULL UNIQUE,
  name        VARCHAR(60) NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('admin','support','dispute_reviewer')),
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE admin_sessions (
  id               UUID PRIMARY KEY,
  admin_id         UUID NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  refresh_hash     TEXT NOT NULL,
  refresh_counter  INTEGER NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at     TIMESTAMPTZ,
  revoked_at       TIMESTAMPTZ
);

CREATE TABLE admin_audit_log (
  id            BIGSERIAL PRIMARY KEY,
  actor_id      UUID REFERENCES admin_users(id),
  action        TEXT NOT NULL,
  target_type   TEXT,
  target_id     TEXT,
  before_json   JSONB,
  after_json    JSONB,
  reason        TEXT,
  ip_hash       TEXT,
  user_agent    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_actor_idx ON admin_audit_log(actor_id, created_at DESC);
CREATE INDEX audit_target_idx ON admin_audit_log(target_type, target_id);
"#;

const DOWN: &str = r#"
DROP TABLE IF EXISTS admin_audit_log;
DROP TABLE IF EXISTS admin_sessions;
DROP TABLE IF EXISTS admin_users;
DROP TABLE IF EXISTS otp_challenges;
DROP TABLE IF EXISTS user_sessions;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS cities;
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
