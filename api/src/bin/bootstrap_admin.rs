use std::sync::Arc;

use bss_api::config::Config;
use bss_api::db;
use bss_api::entities::admin_users;
use bss_api::repositories::admins;
use bss_api::utils::phone;
use sea_orm::DatabaseConnection;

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

    let raw_phone = std::env::var("ADMIN_PHONE").unwrap_or_default();
    let Some(phone) = phone::normalize(&raw_phone) else {
        eprintln!("ADMIN_PHONE must be a valid Iranian mobile number");
        std::process::exit(1);
    };
    let name = std::env::var("ADMIN_NAME")
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| "Admin".to_string());
    let role = std::env::var("ADMIN_ROLE")
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| admin_users::ROLE_ADMIN.to_string());
    if !admin_users::role_is_valid(&role) {
        eprintln!("ADMIN_ROLE must be one of admin, support, dispute_reviewer");
        std::process::exit(1);
    }

    match upsert(&db, &phone, &name, &role).await {
        Ok(()) => println!("admin ready: {} ({}, {})", phone::mask(&phone), name, role),
        Err(err) => {
            eprintln!("bootstrap failed: {err}");
            std::process::exit(1);
        }
    }
}

async fn upsert(
    db: &DatabaseConnection,
    phone_value: &str,
    name: &str,
    role: &str,
) -> Result<(), String> {
    let existing = admins::find_by_phone(db, phone_value)
        .await
        .map_err(|_| "admin lookup failed".to_string())?;
    if existing.is_some() {
        return Ok(());
    }
    admins::insert(
        db,
        phone_value.to_string(),
        name.to_string(),
        role.to_string(),
    )
    .await
    .map_err(|_| "admin insert failed".to_string())?;
    Ok(())
}
