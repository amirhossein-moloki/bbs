use bss_api::config::{AppEnv, Config};
use bss_api::db;
use bss_api::entities::authors;
use bss_api::services::reference_seed::{self, AUTHORS};
use bss_api::utils::text;
use migration::{Migrator, MigratorTrait};
use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
use uuid::Uuid;

fn test_config() -> Config {
    let _ = dotenvy::from_filename("../.env");
    let mut config = Config::from_env().expect("test environment is configured");
    config.app_env = AppEnv::Test;
    config.database_url =
        std::env::var("TEST_DATABASE_URL").expect("TEST_DATABASE_URL must be set");
    config.auto_migrate = false;
    config
}

#[tokio::test]
async fn seeding_reference_names_is_idempotent() {
    let config = test_config();
    let database = db::connect(&config).await.expect("test database");
    Migrator::up(&database, None).await.expect("migrations");

    let suffix = Uuid::now_v7();
    let first_name = format!("آزمون نویسنده {suffix}");
    let second_name = format!("آزمون نویسنده دوم {suffix}");
    let raw = format!("{first_name}\n{second_name}\n{first_name}\n");

    let first = reference_seed::seed(&database, AUTHORS, &raw)
        .await
        .expect("first seed");
    let second = reference_seed::seed(&database, AUTHORS, &raw)
        .await
        .expect("second seed");

    let norms = [text::normalize(&first_name), text::normalize(&second_name)];
    let cleanup = authors::Entity::delete_many()
        .filter(authors::Column::NameNorm.is_in(norms))
        .exec(&database)
        .await;

    assert_eq!(first.names, 2);
    assert_eq!(first.inserted, 2);
    assert_eq!(second.inserted, 0);
    cleanup.expect("cleanup");
}
