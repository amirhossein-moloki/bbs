use std::sync::Arc;

use bss_api::config::Config;
use bss_api::db;
use migration::{Migrator, MigratorTrait};

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    let config = match Config::from_env() {
        Ok(config) => Arc::new(config),
        Err(err) => {
            eprintln!("configuration error: {err}");
            std::process::exit(1);
        }
    };
    let db = match db::connect(&config).await {
        Ok(db) => db,
        Err(err) => {
            eprintln!("database connection failed: {err}");
            std::process::exit(1);
        }
    };
    match Migrator::up(&db, None).await {
        Ok(()) => println!("migrations applied"),
        Err(err) => {
            eprintln!("migration failed: {err}");
            std::process::exit(1);
        }
    }
}
