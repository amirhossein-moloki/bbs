use axum::extract::{Request, State};
use axum::http::Method;
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};

use crate::errors::AppError;
use crate::state::AppState;

const REQUESTED_WITH: &str = "x-requested-with";
const ORIGIN: &str = "origin";
const REFERER: &str = "referer";

pub async fn middleware(State(state): State<AppState>, request: Request, next: Next) -> Response {
    let method = request.method();
    if method == Method::GET || method == Method::HEAD || method == Method::OPTIONS {
        return next.run(request).await;
    }

    let headers = request.headers();
    let requested_with_ok = headers
        .get(REQUESTED_WITH)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|v| v.eq_ignore_ascii_case("XMLHttpRequest"));
    if !requested_with_ok {
        return AppError::CsrfRejected.into_response();
    }

    let expected = state.config.app_url.origin().ascii_serialization();
    let origin_ok = headers
        .get(ORIGIN)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| url::Url::parse(v).ok())
        .is_some_and(|url| url.origin().ascii_serialization() == expected);
    let referer_ok = headers
        .get(REFERER)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| url::Url::parse(v).ok())
        .is_some_and(|url| url.origin().ascii_serialization() == expected);
    if !origin_ok && !referer_ok {
        return AppError::CsrfRejected.into_response();
    }

    next.run(request).await
}

pub fn origin_matches(state: &AppState, headers: &axum::http::HeaderMap) -> bool {
    let expected = state.config.app_url.origin().ascii_serialization();
    headers
        .get(ORIGIN)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| url::Url::parse(v).ok())
        .is_some_and(|url| url.origin().ascii_serialization() == expected)
}
