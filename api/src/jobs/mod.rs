use std::time::Duration;

use chrono::{Duration as ChronoDuration, Utc};

use crate::repositories::{otp, payments as payments_repo};
use crate::services::{
    loans as loans_service, payments as payments_service, refunds as refunds_service, reminders,
    requests as requests_service,
};
use crate::state::AppState;

pub fn spawn(state: AppState) {
    if !state.config.jobs_enabled {
        return;
    }
    tokio::spawn(async move {
        run_once(&state).await;
        let tick = Duration::from_secs(state.config.job_tick_seconds);
        let mut interval = tokio::time::interval(tick);
        interval.tick().await;
        loop {
            interval.tick().await;
            run_once(&state).await;
        }
    });
}

pub async fn run_once(state: &AppState) {
    purge_otp_challenges(state).await;
    reconcile_payments(state).await;
    match loans_service::expire_unpaid(state).await {
        Ok(count) => log_count("expire_payments", count),
        Err(_) => log_failure("expire_payments"),
    }
    match requests_service::expire_stale(state).await {
        Ok(count) => log_count("expire_requests", count),
        Err(_) => log_failure("expire_requests"),
    }
    match reminders::run(state).await {
        Ok(count) => log_count("reminders", count),
        Err(_) => log_failure("reminders"),
    }
    match refunds_service::retry_due(state).await {
        Ok(count) => log_count("refund_retry", count),
        Err(_) => log_failure("refund_retry"),
    }
}

async fn purge_otp_challenges(state: &AppState) {
    let cutoff = Utc::now() - ChronoDuration::hours(24);
    match otp::purge_older_than(&state.db, cutoff).await {
        Ok(_removed) => {}
        Err(_) => log_failure("purge_otp_challenges"),
    }
}

async fn reconcile_payments(state: &AppState) {
    // 15 minutes leaves room for the gateway callback; older rows are reconciled
    // against the provider, and abandoned sessions are failed after two hours.
    let cutoff = Utc::now() - ChronoDuration::minutes(15);
    let rows = match payments_repo::list_pending_before(&state.db, cutoff, 50).await {
        Ok(rows) => rows,
        Err(_) => {
            log_failure("payment_reconcile");
            return;
        }
    };
    for payment in &rows {
        let Some(track_id) = payment.provider_track_id.as_deref() else {
            continue;
        };
        if let Err(err) = payments_service::handle_callback(state, track_id).await {
            tracing::warn!(
                request_id = %crate::utils::request_id::current(),
                job = "payment_reconcile",
                payment_id = %payment.id,
                error = ?err,
                "callback reconcile failed"
            );
        }
    }

    let stale_cutoff = Utc::now() - ChronoDuration::hours(2);
    if let Ok(stale) = payments_repo::list_pending_before(&state.db, stale_cutoff, 50).await {
        for payment in stale {
            if payments_service::mark_failed(state, payment.id, "session_expired")
                .await
                .is_ok()
            {
                log_count("payment_expired_session", 1);
            }
        }
    }
}

fn log_count(job: &'static str, count: u32) {
    if count > 0 {
        tracing::info!(
            request_id = %crate::utils::request_id::current(),
            job,
            affected = count,
            "job finished"
        );
    }
}

fn log_failure(job: &'static str) {
    tracing::error!(
        request_id = %crate::utils::request_id::current(),
        job,
        "job failed"
    );
}
