use chrono::{Duration, Utc};
use rand::Rng;
use sea_orm::TransactionTrait;
use uuid::Uuid;

use crate::entities::users;
use crate::errors::{AppError, AppResult};
use crate::providers::sms::SmsTemplate;
use crate::repositories::{otp, sms_logs, users as users_repo};
use crate::state::AppState;
use crate::utils::hmac;
use crate::utils::phone;

pub struct OtpRequestResult {
    pub challenge_id: Uuid,
    pub expires_in: i64,
    pub resend_after: i64,
}

pub async fn request(state: &AppState, phone_input: &str) -> AppResult<OtpRequestResult> {
    let normalized = phone::normalize(phone_input).ok_or(AppError::AuthInvalidPhone)?;

    let existing = users_repo::find_by_phone(&state.db, &normalized).await?;
    if let Some(user) = &existing {
        if users::status_is_inactive(&user.status) {
            return Err(AppError::AccountInactive);
        }
    }

    let now = Utc::now();
    if let Some(latest) = otp::latest_for_phone(&state.db, &normalized).await? {
        let elapsed = (now - latest.last_sent_at).num_seconds();
        if elapsed < state.config.otp_resend_cooldown_seconds {
            return Err(AppError::AuthRateLimited {
                retry_after_seconds: (state.config.otp_resend_cooldown_seconds - elapsed).max(1)
                    as u64,
            });
        }
    }

    let window_start = now - Duration::hours(1);
    let sent_last_hour = otp::count_since(&state.db, &normalized, window_start).await?;
    if sent_last_hour >= state.config.otp_hourly_limit {
        let oldest = otp::oldest_since(&state.db, &normalized, window_start).await?;
        let retry_after = oldest
            .map(|row| {
                ((row.created_at + Duration::hours(1)) - now)
                    .num_seconds()
                    .max(1) as u64
            })
            .unwrap_or(3600);
        return Err(AppError::AuthRateLimited {
            retry_after_seconds: retry_after,
        });
    }

    let code = format!("{:06}", rand::thread_rng().gen_range(0..1_000_000));
    let code_hash = hmac::hmac_hex(&state.config.otp_pepper, &code);
    let challenge_id = Uuid::now_v7();
    let expires_at = now + Duration::seconds(state.config.otp_ttl_seconds);

    otp::invalidate_active_for_phone(&state.db, &normalized, now).await?;
    let challenge = otp::insert(
        &state.db,
        otp::NewChallenge {
            id: challenge_id,
            phone: normalized.clone(),
            code_hash,
            max_attempts: state.config.otp_max_attempts,
            expires_at,
        },
    )
    .await?;

    let sms_result = state
        .sms
        .send_pattern(SmsTemplate::Otp, &normalized, &[("code", &code)])
        .await;

    match sms_result {
        Ok(receipt) => {
            let log = sms_logs::SmsLogEntry {
                user_id: existing.as_ref().map(|user| user.id),
                phone_masked: Some(phone::mask(&normalized)),
                template: SmsTemplate::Otp.as_str().to_string(),
                status: "sent".to_string(),
                provider_msg_id: receipt.provider_message_id,
                error: None,
            };
            if sms_logs::write(&state.db, log).await.is_err() {
                tracing::warn!(request_id = %crate::utils::request_id::current(), "sms log write failed");
            }
        }
        Err(_) => {
            otp::consume(&state.db, challenge, Utc::now()).await?;
            let log = sms_logs::SmsLogEntry {
                user_id: existing.as_ref().map(|user| user.id),
                phone_masked: Some(phone::mask(&normalized)),
                template: SmsTemplate::Otp.as_str().to_string(),
                status: "failed".to_string(),
                provider_msg_id: None,
                error: Some("provider_error".to_string()),
            };
            if sms_logs::write(&state.db, log).await.is_err() {
                tracing::warn!(request_id = %crate::utils::request_id::current(), "sms log write failed");
            }
            return Err(AppError::SmsFailed);
        }
    }

    Ok(OtpRequestResult {
        challenge_id,
        expires_in: state.config.otp_ttl_seconds,
        resend_after: state.config.otp_resend_cooldown_seconds,
    })
}

pub struct VerifiedOtp {
    pub phone: String,
}

pub async fn verify(state: &AppState, challenge_id: Uuid, code: &str) -> AppResult<VerifiedOtp> {
    let txn = state.db.begin().await?;
    let Some(challenge) = otp::find_by_id_for_update(&txn, challenge_id).await? else {
        txn.rollback().await.ok();
        return Err(AppError::AuthCodeExpired);
    };

    let now = Utc::now();
    if challenge.consumed_at.is_some() {
        txn.rollback().await.ok();
        return Err(AppError::AuthTooManyAttempts);
    }
    if challenge.expires_at <= now {
        otp::consume(&txn, challenge, now).await?;
        txn.commit().await?;
        return Err(AppError::AuthCodeExpired);
    }

    let bypass = state.config.skip_otp && code == "000000";
    if !bypass && !hmac::verify_hmac(&state.config.otp_pepper, code, &challenge.code_hash) {
        let attempts = challenge.attempts.saturating_add(1);
        let updated = otp::increment_attempts(&txn, challenge, attempts).await?;
        if attempts >= updated.max_attempts {
            otp::consume(&txn, updated, now).await?;
            txn.commit().await?;
            return Err(AppError::AuthTooManyAttempts);
        }
        txn.commit().await?;
        return Err(AppError::AuthCodeInvalid {
            attempts_remaining: updated.max_attempts - attempts,
        });
    }

    let phone = challenge.phone.clone();
    otp::consume(&txn, challenge, now).await?;
    txn.commit().await?;
    Ok(VerifiedOtp { phone })
}
