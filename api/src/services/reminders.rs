use chrono::Duration;

use crate::entities::loans;
use crate::errors::AppResult;
use crate::providers::sms::SmsTemplate;
use crate::repositories::{
    events, loans as loans_repo, notifications as notifications_repo, sms_logs, users as users_repo,
};
use crate::state::AppState;
use crate::utils::phone;

struct ReminderSpec {
    /// Days relative to today: +2 = due in two days, -3 = three days overdue.
    offset_days: i64,
    event_key: &'static str,
    kind: &'static str,
    template: SmsTemplate,
    title: &'static str,
    body: &'static str,
}

const REMINDERS: [ReminderSpec; 4] = [
    ReminderSpec {
        offset_days: 2,
        event_key: "reminder_due_2",
        kind: "reminder_due_soon",
        template: SmsTemplate::Due,
        title: "یادآوری تاریخ بازگشت کتاب",
        body: "تا دو روز دیگر مهلت بازگرداندن کتاب به پایان می‌رسد.",
    },
    ReminderSpec {
        offset_days: 0,
        event_key: "reminder_due_today",
        kind: "reminder_due_today",
        template: SmsTemplate::Due,
        title: "امروز آخرین روز امانت است",
        body: "امروز مهلت بازگرداندن کتاب به پایان می‌رسد.",
    },
    ReminderSpec {
        offset_days: -3,
        event_key: "reminder_overdue_3",
        kind: "reminder_overdue_3",
        template: SmsTemplate::Overdue,
        title: "کتاب بازگردانده نشده است",
        body: "سه روز از مهلت بازگشت گذشته است؛ لطفاً با مالک کتاب هماهنگ کنید.",
    },
    ReminderSpec {
        offset_days: -7,
        event_key: "reminder_overdue_7",
        kind: "reminder_overdue_7",
        template: SmsTemplate::Overdue,
        title: "تأخیر طولانی در بازگشت کتاب",
        body: "هفت روز از مهلت بازگشت گذشته است؛ لطفاً هرچه سریع‌تر کتاب را بازگردانید.",
    },
];

pub async fn run(state: &AppState) -> AppResult<u32> {
    let today = super::loans::tehran_today();
    let mut sent = 0;
    for spec in &REMINDERS {
        let due_date = today + Duration::days(spec.offset_days);
        let due_loans = loans_repo::list_active_by_due_date(&state.db, due_date).await?;
        for loan in due_loans {
            if remind_one(state, spec, &loan, due_date).await? {
                sent += 1;
            }
        }
    }
    Ok(sent)
}

async fn remind_one(
    state: &AppState,
    spec: &ReminderSpec,
    loan: &loans::Model,
    due_date: chrono::NaiveDate,
) -> AppResult<bool> {
    let claimed = events::insert_once(
        &state.db,
        loan.id,
        spec.kind,
        spec.event_key,
        serde_json::json!({ "due_date": due_date, "offset_days": spec.offset_days }),
    )
    .await?;
    if !claimed {
        return Ok(false);
    }

    notifications_repo::insert(
        &state.db,
        loan.borrower_id,
        spec.kind,
        spec.title,
        spec.body,
        serde_json::json!({ "loan_id": loan.id, "due_date": due_date }),
    )
    .await?;

    let Some(borrower) = users_repo::find_by_id(&state.db, loan.borrower_id).await? else {
        return Ok(true);
    };
    let date_text = due_date.format("%Y-%m-%d").to_string();
    let days_text = (-spec.offset_days).max(0).to_string();
    let tokens = [("date", date_text.as_str()), ("days", days_text.as_str())];
    let sms_result = state
        .sms
        .send_pattern(spec.template, &borrower.phone, &tokens)
        .await;
    let entry = match sms_result {
        Ok(receipt) => sms_logs::SmsLogEntry {
            user_id: Some(borrower.id),
            phone_masked: Some(phone::mask(&borrower.phone)),
            template: spec.template.as_str().to_string(),
            status: "sent".to_string(),
            provider_msg_id: receipt.provider_message_id,
            error: None,
        },
        Err(_) => {
            tracing::warn!(loan_id = %loan.id, template = spec.template.as_str(), "reminder sms failed");
            sms_logs::SmsLogEntry {
                user_id: Some(borrower.id),
                phone_masked: Some(phone::mask(&borrower.phone)),
                template: spec.template.as_str().to_string(),
                status: "failed".to_string(),
                provider_msg_id: None,
                error: Some("provider_error".to_string()),
            }
        }
    };
    if sms_logs::write(&state.db, entry).await.is_err() {
        tracing::warn!("sms log write failed");
    }
    Ok(true)
}
