use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use std::time::Duration;

use super::{
    CreatePayment, PaymentError, PaymentProvider, RedirectInfo, RefundOutcome, VerifyOutcome,
};
use crate::config::Config;

#[derive(Debug)]
pub struct ZibalPaymentProvider {
    client: reqwest::Client,
    merchant: String,
    base_url: String,
}

#[derive(Debug, Serialize)]
struct RequestBody<'a> {
    merchant: &'a str,
    // Zibal expects Rial amounts; BSS stores IRR (Rial) end-to-end (OQ-07).
    amount: i64,
    #[serde(rename = "callbackUrl")]
    callback_url: &'a str,
    #[serde(rename = "orderId")]
    order_id: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    description: Option<&'a str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    mobile: Option<&'a str>,
}

#[derive(Debug, Serialize)]
struct TrackBody<'a> {
    merchant: &'a str,
    #[serde(rename = "trackId")]
    track_id: &'a str,
}

#[derive(Debug, Deserialize)]
struct ZibalResponse {
    result: i64,
    #[serde(rename = "trackId")]
    track_id: Option<i64>,
    amount: Option<i64>,
    #[serde(rename = "orderId")]
    order_id: Option<String>,
    message: Option<String>,
}

impl ZibalPaymentProvider {
    pub fn new(config: &Config) -> Self {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .build()
            .unwrap_or_default();
        Self {
            client,
            merchant: config.zibal_merchant.clone(),
            base_url: config.zibal_base_url.trim_end_matches('/').to_string(),
        }
    }

    async fn post(&self, path: &str, body: &impl Serialize) -> Result<ZibalResponse, PaymentError> {
        let response = self
            .client
            .post(format!("{}{}", self.base_url, path))
            .json(body)
            .send()
            .await
            .map_err(|_| PaymentError)?;
        response.json().await.map_err(|_| PaymentError)
    }
}

#[async_trait]
impl PaymentProvider for ZibalPaymentProvider {
    fn kind(&self) -> &'static str {
        "zibal"
    }

    async fn request(&self, payment: CreatePayment) -> Result<RedirectInfo, PaymentError> {
        let body = RequestBody {
            merchant: &self.merchant,
            amount: payment.amount_irr,
            callback_url: &payment.callback_url,
            order_id: &payment.order_id,
            description: Some(&payment.description),
            mobile: payment.mobile.as_deref(),
        };
        let response = self.post("/v1/request", &body).await?;
        let track_id = response.track_id.ok_or(PaymentError)?;
        if response.result != 100 {
            tracing::warn!(result = response.result, "zibal request rejected");
            return Err(PaymentError);
        }
        Ok(RedirectInfo {
            track_id: track_id.to_string(),
            redirect_url: format!("{}/start/{}", self.base_url, track_id),
        })
    }

    async fn verify(&self, track_id: &str) -> Result<VerifyOutcome, PaymentError> {
        let body = TrackBody {
            merchant: &self.merchant,
            track_id,
        };
        let response = self.post("/v1/verify", &body).await?;
        match response.result {
            // 100 = freshly verified, 201 = already verified (safe replay).
            100 | 201 => Ok(VerifyOutcome::Paid {
                amount_irr: response.amount.unwrap_or_default(),
                order_id: response.order_id,
            }),
            202 => Ok(VerifyOutcome::Pending),
            other => {
                tracing::warn!(
                    result = other,
                    message = response.message.as_deref().unwrap_or_default(),
                    "zibal verify not paid"
                );
                Ok(VerifyOutcome::Failed {
                    reason: format!("zibal_result_{other}"),
                })
            }
        }
    }

    async fn refund(&self, track_id: &str, amount_irr: i64) -> Result<RefundOutcome, PaymentError> {
        #[derive(Serialize)]
        struct RefundBody<'a> {
            merchant: &'a str,
            #[serde(rename = "trackId")]
            track_id: &'a str,
            amount: i64,
        }
        let body = RefundBody {
            merchant: &self.merchant,
            track_id,
            amount: amount_irr,
        };
        let response = self.post("/v1/refund", &body).await?;
        if response.result == 100 {
            Ok(RefundOutcome::Completed {
                provider_ref: response.track_id.map(|id| id.to_string()),
            })
        } else {
            Ok(RefundOutcome::Failed {
                reason: format!("zibal_result_{}", response.result),
            })
        }
    }
}
