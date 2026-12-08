pub mod melipayamak;
pub mod mock;

pub use melipayamak::MelipayamakSms;
pub use mock::MockSms;

use async_trait::async_trait;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SmsTemplate {
    Otp,
    Handover,
    Return,
    Due,
    Overdue,
}

impl SmsTemplate {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Otp => "otp",
            Self::Handover => "handover",
            Self::Return => "return",
            Self::Due => "due",
            Self::Overdue => "overdue",
        }
    }
}

#[derive(Debug, Clone)]
pub struct SmsReceipt {
    pub provider_message_id: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SmsError;

#[async_trait]
pub trait SmsProvider: Send + Sync {
    async fn send_pattern(
        &self,
        template: SmsTemplate,
        to: &str,
        tokens: &[(&str, &str)],
    ) -> Result<SmsReceipt, SmsError>;

    fn last_code_for_test(&self, _phone: &str) -> Option<String> {
        None
    }
}
