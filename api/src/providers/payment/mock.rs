use std::collections::HashMap;
use std::sync::Mutex;

use async_trait::async_trait;
use uuid::Uuid;

use super::{
    CreatePayment, PaymentError, PaymentProvider, RedirectInfo, RefundOutcome, VerifyOutcome,
};
use crate::config::Config;

#[derive(Debug, Clone)]
struct MockPayment {
    amount_irr: i64,
    order_id: String,
    success: bool,
}

/// Deterministic sandbox gateway: `verify` reports success immediately, so a browser
/// following `redirect_url` lands on the callback and completes the flow offline.
#[derive(Debug)]
pub struct MockPaymentProvider {
    payments: Mutex<HashMap<String, MockPayment>>,
    callback_base: String,
}

impl MockPaymentProvider {
    pub fn new(config: &Config) -> Self {
        let callback_base = format!(
            "{}/api/v1/payments/callback",
            config.api_url.as_str().trim_end_matches('/')
        );
        Self {
            payments: Mutex::new(HashMap::new()),
            callback_base,
        }
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, HashMap<String, MockPayment>> {
        self.payments
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

#[async_trait]
impl PaymentProvider for MockPaymentProvider {
    fn kind(&self) -> &'static str {
        "mock"
    }

    async fn request(&self, payment: CreatePayment) -> Result<RedirectInfo, PaymentError> {
        let track_id = format!("mock-{}", Uuid::now_v7());
        self.lock().insert(
            track_id.clone(),
            MockPayment {
                amount_irr: payment.amount_irr,
                order_id: payment.order_id,
                success: true,
            },
        );
        Ok(RedirectInfo {
            redirect_url: format!("{}?trackId={track_id}", self.callback_base),
            track_id,
        })
    }

    async fn verify(&self, track_id: &str) -> Result<VerifyOutcome, PaymentError> {
        match self.lock().get(track_id) {
            Some(payment) if payment.success => Ok(VerifyOutcome::Paid {
                amount_irr: payment.amount_irr,
                order_id: Some(payment.order_id.clone()),
            }),
            Some(_) => Ok(VerifyOutcome::Failed {
                reason: "mock_declined".to_string(),
            }),
            None => Ok(VerifyOutcome::Failed {
                reason: "unknown_track".to_string(),
            }),
        }
    }

    async fn refund(
        &self,
        _track_id: &str,
        _amount_irr: i64,
    ) -> Result<RefundOutcome, PaymentError> {
        Ok(RefundOutcome::Completed {
            provider_ref: Some(format!("mock-refund-{}", Uuid::now_v7())),
        })
    }

    fn set_mock_outcome(&self, track_id: &str, success: bool) -> bool {
        let mut guard = self.lock();
        if let Some(payment) = guard.get_mut(track_id) {
            payment.success = success;
            true
        } else {
            false
        }
    }
}
