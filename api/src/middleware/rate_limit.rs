use std::collections::{HashMap, VecDeque};
use std::net::SocketAddr;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use axum::extract::{ConnectInfo, Request, State};
use axum::http::HeaderValue;
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};

use crate::errors::AppError;
use crate::state::AppState;
use crate::utils::ip;

#[derive(Debug, Default)]
pub struct RateLimiter {
    windows: Mutex<HashMap<String, VecDeque<Instant>>>,
}

#[derive(Debug, Clone, Copy)]
pub struct RateLimitOutcome {
    pub allowed: bool,
    pub limit: u32,
    pub remaining: u32,
    pub reset_seconds: u64,
    pub retry_after_seconds: u64,
}

impl RateLimiter {
    pub fn check(&self, key: &str, limit: u32, window: Duration) -> RateLimitOutcome {
        let now = Instant::now();
        let mut windows = self.windows.lock().unwrap_or_else(|p| p.into_inner());
        let entries = windows.entry(key.to_string()).or_default();
        while entries
            .front()
            .is_some_and(|at| now.duration_since(*at) >= window)
        {
            entries.pop_front();
        }

        let reset_seconds = entries
            .front()
            .map(|at| {
                window
                    .saturating_sub(now.duration_since(*at))
                    .as_secs()
                    .max(1)
            })
            .unwrap_or(window.as_secs());

        if entries.len() >= limit as usize {
            return RateLimitOutcome {
                allowed: false,
                limit,
                remaining: 0,
                reset_seconds,
                retry_after_seconds: reset_seconds,
            };
        }

        entries.push_back(now);
        let outcome = RateLimitOutcome {
            allowed: true,
            limit,
            remaining: limit.saturating_sub(entries.len() as u32),
            reset_seconds,
            retry_after_seconds: 0,
        };
        if windows.len() > 10_000 {
            windows.retain(|_, queue| !queue.is_empty());
        }
        outcome
    }
}

fn peer(request: &Request) -> Option<SocketAddr> {
    request
        .extensions()
        .get::<ConnectInfo<SocketAddr>>()
        .map(|info| info.0)
}

fn apply_headers(response: &mut Response, outcome: RateLimitOutcome) {
    let headers = response.headers_mut();
    if let Ok(value) = HeaderValue::from_str(&outcome.limit.to_string()) {
        headers.insert("x-ratelimit-limit", value);
    }
    if let Ok(value) = HeaderValue::from_str(&outcome.remaining.to_string()) {
        headers.insert("x-ratelimit-remaining", value);
    }
    if let Ok(value) = HeaderValue::from_str(&outcome.reset_seconds.to_string()) {
        headers.insert("x-ratelimit-reset", value);
    }
}

pub async fn global(State(state): State<AppState>, request: Request, next: Next) -> Response {
    let ip = ip::client_ip(request.headers(), peer(&request), state.config.trust_proxy);
    let outcome = state.rate_limiter.check(
        &format!("global:{ip}"),
        state.config.rate_global_per_minute,
        Duration::from_secs(60),
    );
    if !outcome.allowed {
        let mut response = AppError::LimitExceeded {
            retry_after_seconds: Some(outcome.retry_after_seconds),
        }
        .into_response();
        apply_headers(&mut response, outcome);
        return response;
    }
    let mut response = next.run(request).await;
    apply_headers(&mut response, outcome);
    response
}

pub async fn auth(State(state): State<AppState>, request: Request, next: Next) -> Response {
    let ip = ip::client_ip(request.headers(), peer(&request), state.config.trust_proxy);
    let outcome = state.rate_limiter.check(
        &format!("auth:{ip}"),
        state.config.rate_auth_per_minute,
        Duration::from_secs(60),
    );
    if !outcome.allowed {
        let mut response = AppError::AuthRateLimited {
            retry_after_seconds: outcome.retry_after_seconds,
        }
        .into_response();
        apply_headers(&mut response, outcome);
        return response;
    }
    let mut response = next.run(request).await;
    apply_headers(&mut response, outcome);
    response
}
