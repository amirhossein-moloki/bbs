use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use async_trait::async_trait;
use uuid::Uuid;

use super::{SmsError, SmsProvider, SmsReceipt, SmsTemplate};

#[derive(Debug)]
pub struct MockSms {
    last_codes: Mutex<HashMap<String, (String, Instant)>>,
}

impl MockSms {
    pub fn new() -> Self {
        Self {
            last_codes: Mutex::new(HashMap::new()),
        }
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, HashMap<String, (String, Instant)>> {
        self.last_codes
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

impl Default for MockSms {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl SmsProvider for MockSms {
    async fn send_pattern(
        &self,
        _template: SmsTemplate,
        to: &str,
        tokens: &[(&str, &str)],
    ) -> Result<SmsReceipt, SmsError> {
        if let Some((_, code)) = tokens.iter().find(|(name, _)| *name == "code") {
            let mut guard = self.lock();
            guard.retain(|_, (_, sent_at)| sent_at.elapsed() < Duration::from_secs(900));
            guard.insert(to.to_string(), ((*code).to_string(), Instant::now()));
        }
        Ok(SmsReceipt {
            provider_message_id: Some(format!("mock-{}", Uuid::now_v7())),
        })
    }

    fn last_code_for_test(&self, phone: &str) -> Option<String> {
        let mut guard = self.lock();
        guard.retain(|_, (_, sent_at)| sent_at.elapsed() < Duration::from_secs(900));
        guard.get(phone).map(|(code, _)| code.clone())
    }
}
