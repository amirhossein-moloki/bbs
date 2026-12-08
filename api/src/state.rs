use std::sync::Arc;

use sea_orm::DatabaseConnection;
use tokio::sync::broadcast;

use crate::config::{Config, PaymentProviderKind};
use crate::middleware::rate_limit::RateLimiter;
use crate::providers::payment::{MockPaymentProvider, PaymentProvider, ZibalPaymentProvider};
use crate::providers::sms::SmsProvider;
use crate::providers::storage::StorageProvider;
use crate::services::chat::ChatEvent;
use crate::services::jwt::JwtService;

#[derive(Clone)]
pub struct AppState {
    pub db: DatabaseConnection,
    pub config: Arc<Config>,
    pub jwt: Arc<JwtService>,
    pub sms: Arc<dyn SmsProvider>,
    pub storage: Arc<dyn StorageProvider>,
    pub payment: Arc<dyn PaymentProvider>,
    pub rate_limiter: Arc<RateLimiter>,
    pub chat: broadcast::Sender<ChatEvent>,
}

impl AppState {
    pub fn new(
        db: DatabaseConnection,
        config: Arc<Config>,
        sms: Arc<dyn SmsProvider>,
        storage: Arc<dyn StorageProvider>,
    ) -> Self {
        let jwt = Arc::new(JwtService::new(&config));
        let payment: Arc<dyn PaymentProvider> = match config.payment_provider {
            PaymentProviderKind::Mock => Arc::new(MockPaymentProvider::new(&config)),
            PaymentProviderKind::Zibal => Arc::new(ZibalPaymentProvider::new(&config)),
        };
        let (chat, _) = broadcast::channel(256);
        Self {
            db,
            config,
            jwt,
            sms,
            storage,
            payment,
            rate_limiter: Arc::new(RateLimiter::default()),
            chat,
        }
    }
}
