use std::time::Duration;

use async_trait::async_trait;
use reqwest::Client;
use serde::Deserialize;

use super::{SmsError, SmsProvider, SmsReceipt, SmsTemplate};
use crate::config::Config;

const ENDPOINT: &str = "https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber";

pub struct MelipayamakSms {
    client: Client,
    username: String,
    password: String,
    body_ids: BodyIds,
}

struct BodyIds {
    otp: String,
    handover: Option<String>,
    ret: Option<String>,
    due: Option<String>,
    overdue: Option<String>,
}

impl MelipayamakSms {
    pub fn new(config: &Config) -> Self {
        let client = Client::builder()
            .timeout(Duration::from_secs(10))
            .build()
            .expect("failed to build the SMS HTTP client");
        Self {
            client,
            username: config.melipayamak_username.clone().unwrap_or_default(),
            password: config.melipayamak_password.clone().unwrap_or_default(),
            body_ids: BodyIds {
                otp: config.melipayamak_otp_body_id.clone().unwrap_or_default(),
                handover: config.melipayamak_handover_body_id.clone(),
                ret: config.melipayamak_return_body_id.clone(),
                due: config.melipayamak_due_body_id.clone(),
                overdue: config.melipayamak_overdue_body_id.clone(),
            },
        }
    }

    fn body_id(&self, template: SmsTemplate) -> Result<&str, SmsError> {
        let value = match template {
            SmsTemplate::Otp => Some(self.body_ids.otp.as_str()),
            SmsTemplate::Handover => self.body_ids.handover.as_deref(),
            SmsTemplate::Return => self.body_ids.ret.as_deref(),
            SmsTemplate::Due => self.body_ids.due.as_deref(),
            SmsTemplate::Overdue => self.body_ids.overdue.as_deref(),
        };
        value.filter(|v| !v.is_empty()).ok_or(SmsError)
    }
}

#[derive(Deserialize)]
struct Response {
    #[serde(rename = "RetStatus")]
    ret_status: i32,
    #[serde(rename = "Value", default)]
    value: String,
}

#[async_trait]
impl SmsProvider for MelipayamakSms {
    async fn send_pattern(
        &self,
        template: SmsTemplate,
        to: &str,
        tokens: &[(&str, &str)],
    ) -> Result<SmsReceipt, SmsError> {
        let body_id = self.body_id(template)?;
        let text = tokens
            .iter()
            .map(|(_, value)| *value)
            .collect::<Vec<_>>()
            .join(";");
        let response = self
            .client
            .post(ENDPOINT)
            .form(&[
                ("username", self.username.as_str()),
                ("password", self.password.as_str()),
                ("text", text.as_str()),
                ("to", to),
                ("bodyId", body_id),
            ])
            .send()
            .await
            .map_err(|_| SmsError)?;

        if !response.status().is_success() {
            tracing::warn!(
                status = response.status().as_u16(),
                "sms provider http failure"
            );
            return Err(SmsError);
        }
        let body: Response = response.json().await.map_err(|_| SmsError)?;
        if body.ret_status != 1 {
            tracing::warn!(
                ret_status = body.ret_status,
                "sms provider rejected request"
            );
            return Err(SmsError);
        }
        Ok(SmsReceipt {
            provider_message_id: if body.value.is_empty() {
                None
            } else {
                Some(body.value)
            },
        })
    }
}
