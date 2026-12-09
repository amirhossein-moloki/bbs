use std::net::SocketAddr;
use std::sync::Arc;

use bss_api::config::Config;
use bss_api::providers::sms::{MelipayamakSms, MockSms, SmsProvider};
use bss_api::providers::storage::{MockStorage, S3Storage, StorageProvider};
use bss_api::state::AppState;
use bss_api::{db, jobs, routes};
use migration::{Migrator, MigratorTrait};
use tracing_subscriber::EnvFilter;

fn load_environment() {
    bss_api::utils::env::load_env(None).ok();
}

#[tokio::main]
async fn main() {
    load_environment();

    let config = match Config::from_env() {
        Ok(config) => Arc::new(config),
        Err(err) => {
            eprintln!("configuration error: {err}");
            std::process::exit(1);
        }
    };

    tracing_subscriber::fmt()
        .json()
        .with_env_filter(
            EnvFilter::try_new(&config.log_level).unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();

    let db = match db::connect(&config).await {
        Ok(db) => db,
        Err(err) => {
            tracing::error!(error = %err, "database connection failed");
            std::process::exit(1);
        }
    };

    if config.auto_migrate {
        if let Err(err) = Migrator::up(&db, None).await {
            tracing::error!(error = %err, "automatic migration failed");
            std::process::exit(1);
        }
    }

    let sms: Arc<dyn SmsProvider> = match config.sms_provider {
        bss_api::config::SmsProviderKind::Mock => Arc::new(MockSms::new()),
        bss_api::config::SmsProviderKind::Melipayamak => Arc::new(MelipayamakSms::new(&config)),
    };

    let storage: Arc<dyn StorageProvider> = match config.storage_provider {
        bss_api::config::StorageProviderKind::Mock => Arc::new(MockStorage::new(&config)),
        bss_api::config::StorageProviderKind::S3 => Arc::new(S3Storage::new(&config)),
    };
    if let Err(_err) = storage.ensure_ready().await {
        tracing::error!("storage is not writable");
        std::process::exit(1);
    }

    let state = AppState::new(db, config.clone(), sms, storage);
    jobs::spawn(state.clone());

    let router = routes::build_router(state);
    let listener = match tokio::net::TcpListener::bind(&config.bind_addr).await {
        Ok(listener) => listener,
        Err(err) => {
            tracing::error!(error = %err, address = %config.bind_addr, "bind failed");
            std::process::exit(1);
        }
    };

    tracing::info!(
        env = config.app_env.as_str(),
        address = %config.bind_addr,
        "bss api starting"
    );
    if config.skip_otp {
        tracing::warn!("SKIP_OTP enabled: 000000 accepts any live OTP challenge");
    }

    if let Err(err) = axum::serve(
        listener,
        router.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await
    {
        tracing::error!(error = %err, "server stopped");
        std::process::exit(1);
    }
}
