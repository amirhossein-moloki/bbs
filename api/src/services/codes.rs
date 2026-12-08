use chrono::{DateTime, Duration, FixedOffset, Utc};
use rand::Rng;
use sea_orm::{ActiveModelTrait, Set, TransactionTrait};
use uuid::Uuid;

use crate::entities::{loans, verification_codes};
use crate::errors::{AppError, AppResult};
use crate::providers::sms::SmsTemplate;
use crate::repositories::{
    codes as codes_repo, events, loans as loans_repo, notifications as notifications_repo,
    sms_logs, users as users_repo,
};
use crate::services::loans::LoanTransition;
use crate::state::AppState;
use crate::utils::{hmac, phone};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CodePurpose {
    Handover,
    Return,
}

impl CodePurpose {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Handover => "handover",
            Self::Return => "return",
        }
    }

    fn template(self) -> SmsTemplate {
        match self {
            Self::Handover => SmsTemplate::Handover,
            Self::Return => SmsTemplate::Return,
        }
    }
}

pub struct CodeStart {
    pub expires_in: i64,
    pub sent_to: &'static str,
}

pub async fn start(
    state: &AppState,
    user_id: Uuid,
    loan_id: Uuid,
    purpose: CodePurpose,
) -> AppResult<CodeStart> {
    let loan = loans_repo::find_by_id(&state.db, loan_id)
        .await?
        .ok_or(AppError::NotFound)?;
    let (recipient_id, sent_to) = authorize(&loan, user_id, purpose)?;
    let now = Utc::now();

    if let Some(latest) =
        codes_repo::latest_for_purpose(&state.db, loan_id, purpose.as_str()).await?
    {
        let elapsed = (now - latest.created_at).num_seconds();
        if elapsed < state.config.code_resend_cooldown_seconds {
            return Err(AppError::CodeCooldown {
                retry_after_seconds: (state.config.code_resend_cooldown_seconds - elapsed).max(1)
                    as u64,
            });
        }
    }
    let window_start = now - Duration::hours(1);
    let sent_last_hour =
        codes_repo::count_since(&state.db, loan_id, purpose.as_str(), window_start).await?;
    if sent_last_hour > state.config.code_hourly_limit as u64 {
        let retry_after =
            codes_repo::oldest_since(&state.db, loan_id, purpose.as_str(), window_start)
                .await?
                .map(|row| {
                    ((row.created_at + Duration::hours(1)) - now)
                        .num_seconds()
                        .max(1) as u64
                })
                .unwrap_or(3600);
        return Err(AppError::CodeCooldown {
            retry_after_seconds: retry_after,
        });
    }

    let recipient = users_repo::find_by_id(&state.db, recipient_id)
        .await?
        .ok_or(AppError::NotFound)?;

    let code = format!("{:06}", rand::thread_rng().gen_range(0..1_000_000));
    let code_hash = hmac::hmac_hex(
        &state.config.code_pepper,
        &format!("{loan_id}:{}:{code}", purpose.as_str()),
    );
    let expires_at = now + Duration::seconds(state.config.code_ttl_seconds);
    let code_id = Uuid::now_v7();

    let txn = state.db.begin().await?;
    let result = async {
        codes_repo::invalidate_active(&txn, loan_id, purpose.as_str(), now).await?;
        codes_repo::insert(
            &txn,
            verification_codes::ActiveModel {
                id: Set(code_id),
                loan_id: Set(loan_id),
                purpose: Set(purpose.as_str().to_string()),
                code_hash: Set(code_hash),
                sent_to_user_id: Set(recipient.id),
                attempts: Set(0),
                max_attempts: Set(state.config.code_max_attempts),
                resend_count: Set(0),
                expires_at: Set(expires_at),
                consumed_at: Set(None),
                created_at: Set(now),
            },
        )
        .await?;
        events::insert(
            &txn,
            loan_id,
            &format!("{}_code_sent", purpose.as_str()),
            Some(user_id),
            serde_json::json!({ "sent_to": sent_to }),
        )
        .await?;
        Ok(())
    }
    .await;
    if let Err(err) = result {
        txn.rollback().await.ok();
        return Err(err);
    }
    txn.commit().await?;

    let sms_result = state
        .sms
        .send_pattern(purpose.template(), &recipient.phone, &[("code", &code)])
        .await;
    let sms_failed = sms_result.is_err();
    let entry = match sms_result {
        Ok(receipt) => sms_logs::SmsLogEntry {
            user_id: Some(recipient.id),
            phone_masked: Some(phone::mask(&recipient.phone)),
            template: purpose.template().as_str().to_string(),
            status: "sent".to_string(),
            provider_msg_id: receipt.provider_message_id,
            error: None,
        },
        Err(_) => {
            let _ = codes_repo::invalidate_active(&state.db, loan_id, purpose.as_str(), Utc::now())
                .await;
            sms_logs::SmsLogEntry {
                user_id: Some(recipient.id),
                phone_masked: Some(phone::mask(&recipient.phone)),
                template: purpose.template().as_str().to_string(),
                status: "failed".to_string(),
                provider_msg_id: None,
                error: Some("provider_error".to_string()),
            }
        }
    };
    if sms_logs::write(&state.db, entry).await.is_err() {
        tracing::warn!("sms log write failed");
    }
    if sms_failed {
        return Err(AppError::SmsFailed);
    }

    Ok(CodeStart {
        expires_in: state.config.code_ttl_seconds,
        sent_to,
    })
}

pub async fn confirm(
    state: &AppState,
    user_id: Uuid,
    loan_id: Uuid,
    purpose: CodePurpose,
    code: &str,
) -> AppResult<LoanTransition> {
    let txn = state.db.begin().await?;
    // Wrong/expired attempts must persist even though the transition errors out.
    let mut commit_on_error = false;
    let result = async {
        let loan = loans_repo::find_by_id_for_update(&txn, loan_id)
            .await?
            .ok_or(AppError::NotFound)?;
        authorize(&loan, user_id, purpose)?;
        let now = Utc::now();

        let Some(stored) =
            codes_repo::latest_active_for_update(&txn, loan_id, purpose.as_str()).await?
        else {
            return Err(AppError::CodeNotAllowed);
        };

        if stored.expires_at <= now {
            let mut expired: verification_codes::ActiveModel = stored.into();
            expired.consumed_at = Set(Some(now));
            expired.update(&txn).await?;
            commit_on_error = true;
            return Err(AppError::CodeExpired);
        }

        let expected = hmac::hmac_hex(
            &state.config.code_pepper,
            &format!("{loan_id}:{}:{code}", purpose.as_str()),
        );
        if !hmac::secure_eq(&expected, &stored.code_hash) {
            let attempts = stored.attempts.saturating_add(1);
            let max_attempts = stored.max_attempts;
            let mut failed: verification_codes::ActiveModel = stored.into();
            failed.attempts = Set(attempts);
            if attempts >= max_attempts {
                failed.consumed_at = Set(Some(now));
                failed.update(&txn).await?;
                commit_on_error = true;
                return Err(AppError::CodeTooManyAttempts);
            }
            failed.update(&txn).await?;
            commit_on_error = true;
            return Err(AppError::CodeInvalid {
                attempts_remaining: max_attempts - attempts,
            });
        }

        let mut consumed: verification_codes::ActiveModel = stored.into();
        consumed.consumed_at = Set(Some(now));
        consumed.update(&txn).await?;

        let transition = match purpose {
            CodePurpose::Handover => {
                let due_date = due_date_for(loan.duration_days);
                let mut active: loans::ActiveModel = loan.clone().into();
                active.status = Set("active".to_string());
                active.handover_confirmed_at = Set(Some(now));
                active.due_date = Set(Some(due_date));
                active.updated_at = Set(now);
                let saved = active.update(&txn).await?;
                events::insert(
                    &txn,
                    loan.id,
                    "handover_confirmed",
                    Some(user_id),
                    serde_json::json!({ "due_date": due_date }),
                )
                .await?;
                notifications_repo::insert(
                    &txn,
                    loan.borrower_id,
                    "handover_confirmed",
                    "تحویل کتاب ثبت شد",
                    "امانت فعال شد؛ تاریخ بازگشت را به یاد داشته باشید.",
                    serde_json::json!({ "loan_id": loan.id, "due_date": due_date }),
                )
                .await?;
                notifications_repo::insert(
                    &txn,
                    loan.owner_id,
                    "handover_confirmed",
                    "تحویل کتاب تأیید شد",
                    "کد تحویل پذیرفته شد و امانت فعال شد.",
                    serde_json::json!({ "loan_id": loan.id, "due_date": due_date }),
                )
                .await?;
                LoanTransition {
                    loan: saved,
                    due_date: Some(due_date),
                    returned_at: None,
                }
            }
            CodePurpose::Return => {
                let mut completed: loans::ActiveModel = loan.clone().into();
                completed.status = Set("completed".to_string());
                completed.returned_at = Set(Some(now));
                completed.updated_at = Set(now);
                let saved = completed.update(&txn).await?;
                events::insert(
                    &txn,
                    loan.id,
                    "return_confirmed",
                    Some(user_id),
                    serde_json::json!({ "returned_at": now }),
                )
                .await?;
                notifications_repo::insert(
                    &txn,
                    loan.owner_id,
                    "return_confirmed",
                    "بازگشت کتاب ثبت شد",
                    "کتاب به شما بازگردانده شد؛ می‌توانید امتیاز دهید.",
                    serde_json::json!({ "loan_id": loan.id }),
                )
                .await?;
                notifications_repo::insert(
                    &txn,
                    loan.borrower_id,
                    "return_confirmed",
                    "بازگشت کتاب تأیید شد",
                    "امانت با موفقیت پایان یافت.",
                    serde_json::json!({ "loan_id": loan.id }),
                )
                .await?;
                LoanTransition {
                    loan: saved,
                    due_date: None,
                    returned_at: Some(now),
                }
            }
        };

        Ok(transition)
    }
    .await;

    match result {
        Ok(transition) => {
            txn.commit().await?;
            Ok(transition)
        }
        Err(err) => {
            if commit_on_error {
                txn.commit().await?;
            } else {
                txn.rollback().await.ok();
            }
            Err(err)
        }
    }
}

fn authorize(
    loan: &loans::Model,
    user_id: Uuid,
    purpose: CodePurpose,
) -> AppResult<(Uuid, &'static str)> {
    match purpose {
        CodePurpose::Handover => {
            if loan.owner_id != user_id {
                return Err(AppError::CodeNotAllowed);
            }
            if loan.status != "awaiting_handover" {
                return Err(AppError::CodeNotAllowed);
            }
            Ok((loan.borrower_id, "borrower"))
        }
        CodePurpose::Return => {
            if loan.borrower_id != user_id {
                return Err(AppError::CodeNotAllowed);
            }
            if loan.status != "active" {
                return Err(AppError::CodeNotAllowed);
            }
            Ok((loan.owner_id, "owner"))
        }
    }
}

fn due_date_for(duration_days: i16) -> chrono::NaiveDate {
    let tehran = FixedOffset::east_opt(3 * 3600 + 1800).expect("valid offset");
    let today: DateTime<FixedOffset> = Utc::now().with_timezone(&tehran);
    today.date_naive() + Duration::days(duration_days as i64)
}
