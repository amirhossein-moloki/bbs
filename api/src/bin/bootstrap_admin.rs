use std::sync::Arc;

use bss_api::config::Config;
use bss_api::db;
use bss_api::entities::admin_users;
use bss_api::repositories::admins;
use bss_api::services::admin_users::{self as admin_service, CreateAdminInput};
use bss_api::services::auth::ClientMeta;
use bss_api::utils::{env as env_util, phone};

#[tokio::main]
async fn main() {
    env_util::load_env(None).ok();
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
    let Some(normalized) = phone::normalize(&raw_phone) else {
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

    match admins::find_by_phone(&db, &normalized).await {
        Ok(Some(_)) => {
            println!(
                "admin ready: {} ({}, {})",
                phone::mask(&normalized),
                name,
                role
            );
        }
        Ok(None) => {
            let meta = ClientMeta {
                user_agent: Some("bootstrap_admin".to_string()),
                ip_hash: None,
            };
            match admin_service::create_admin(
                &db,
                None,
                CreateAdminInput {
                    user_id: None,
                    phone: Some(normalized.clone()),
                    name: Some(name.clone()),
                    role: role.clone(),
                    reason: Some("bootstrap_admin".to_string()),
                    upsert: false,
                },
                &meta,
            )
            .await
            {
                Ok(_) => println!(
                    "admin ready: {} ({}, {})",
                    phone::mask(&normalized),
                    name,
                    role
                ),
                Err(err) => {
                    eprintln!("bootstrap failed: {}", err.message());
                    std::process::exit(1);
                }
            }
        }
        Err(_) => {
            eprintln!("bootstrap failed: admin lookup failed");
            std::process::exit(1);
        }
    }
}
