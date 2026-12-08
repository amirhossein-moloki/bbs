pub mod mock;
pub mod zibal;

pub use mock::MockPaymentProvider;
pub use zibal::ZibalPaymentProvider;

use async_trait::async_trait;

#[derive(Debug, Clone)]
pub struct CreatePayment {
    pub amount_irr: i64,
    pub order_id: String,
    pub callback_url: String,
    pub description: String,
    pub mobile: Option<String>,
}

#[derive(Debug, Clone)]
pub struct RedirectInfo {
    pub track_id: String,
    pub redirect_url: String,
}

#[derive(Debug, Clone)]
pub enum VerifyOutcome {
    Paid {
        amount_irr: i64,
        order_id: Option<String>,
    },
    Failed {
        reason: String,
    },
    Pending,
}

#[derive(Debug, Clone)]
pub enum RefundOutcome {
    Completed { provider_ref: Option<String> },
    Failed { reason: String },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PaymentError;

#[async_trait]
pub trait PaymentProvider: Send + Sync {
    fn kind(&self) -> &'static str;

    async fn request(&self, payment: CreatePayment) -> Result<RedirectInfo, PaymentError>;

    async fn verify(&self, track_id: &str) -> Result<VerifyOutcome, PaymentError>;

    async fn refund(&self, track_id: &str, amount_irr: i64) -> Result<RefundOutcome, PaymentError>;

    /// Dev-only hook used by `/payments/mock/complete`; returns false for real providers.
    fn set_mock_outcome(&self, _track_id: &str, _success: bool) -> bool {
        false
    }
}
