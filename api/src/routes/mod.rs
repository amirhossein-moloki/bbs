use std::path::PathBuf;

use axum::extract::DefaultBodyLimit;
use axum::http::header;
use axum::response::IntoResponse;
use axum::routing::{delete, get, patch, post};
use axum::Router;
use tower::ServiceBuilder;
use tower_http::services::ServeDir;

use crate::handlers;
use crate::middleware::{rate_limit, security_headers};
use crate::state::AppState;
use crate::utils::{csrf, request_id};

const OPENAPI_YAML: &str = include_str!("../../../docs/06-api/openapi.yaml");

async fn openapi_spec() -> impl IntoResponse {
    (
        [
            (header::CONTENT_TYPE, "application/yaml; charset=utf-8"),
            (header::CACHE_CONTROL, "no-store"),
        ],
        OPENAPI_YAML,
    )
}

fn swagger_ui_dir() -> PathBuf {
    ["static/swagger-ui", "api/static/swagger-ui"]
        .iter()
        .map(PathBuf::from)
        .find(|path| path.join("index.html").is_file())
        .unwrap_or_else(|| PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("static/swagger-ui"))
}

pub fn build_router(state: AppState) -> Router {
    let auth_limited = Router::new()
        .route("/otp/request", post(handlers::auth::otp_request))
        .route("/otp/verify", post(handlers::auth::otp_verify))
        .route("/refresh", post(handlers::auth::refresh))
        .route("/logout", post(handlers::auth::logout))
        .route_layer(axum::middleware::from_fn_with_state(
            state.clone(),
            rate_limit::auth,
        ));

    let admin_auth_limited = Router::new()
        .route("/otp/request", post(handlers::admin_auth::otp_request))
        .route("/otp/verify", post(handlers::admin_auth::otp_verify))
        .route("/refresh", post(handlers::admin_auth::refresh))
        .route("/logout", post(handlers::admin_auth::logout))
        .route_layer(axum::middleware::from_fn_with_state(
            state.clone(),
            rate_limit::auth,
        ));

    let api = Router::new()
        .nest("/auth", auth_limited)
        .nest("/admin/auth", admin_auth_limited)
        .route("/admin/me", get(handlers::admin_auth::me))
        .route(
            "/admin/admins",
            get(handlers::admin_users::list_admins).post(handlers::admin_users::create_admin),
        )
        .route(
            "/admin/admins/:id",
            patch(handlers::admin_users::update_admin),
        )
        .route("/admin/users", get(handlers::admin_users::list_users))
        .route("/admin/users/:id", get(handlers::admin_users::get_user))
        .route(
            "/admin/users/:id/suspend",
            post(handlers::admin_users::suspend_user),
        )
        .route(
            "/admin/users/:id/unsuspend",
            post(handlers::admin_users::unsuspend_user),
        )
        .route(
            "/me",
            get(handlers::me::get_me).patch(handlers::me::update_me),
        )
        .route("/me/avatar", post(handlers::me::upload_avatar))
        .route("/me/books", get(handlers::books::mine))
        .route("/me/requests", get(handlers::requests::mine))
        .route("/me/incoming-requests", get(handlers::requests::incoming))
        .route("/me/loans", get(handlers::loans::mine))
        .route(
            "/books",
            get(handlers::books::list).post(handlers::books::create),
        )
        .route(
            "/books/:id",
            get(handlers::books::get)
                .patch(handlers::books::update)
                .delete(handlers::books::remove),
        )
        .route("/books/:id/images", post(handlers::books::upload_image))
        .route(
            "/books/:id/images/:image_id",
            delete(handlers::books::delete_image),
        )
        .route("/books/:id/requests", post(handlers::requests::create))
        .route("/requests/:id", get(handlers::requests::get))
        .route("/requests/:id/accept", post(handlers::requests::accept))
        .route("/requests/:id/reject", post(handlers::requests::reject))
        .route("/requests/:id/cancel", post(handlers::requests::cancel))
        .route("/loans/:id", get(handlers::loans::get))
        .route("/loans/:id/payment", post(handlers::loans::init_payment))
        .route(
            "/loans/:id/handover/start",
            post(handlers::loans::handover_start),
        )
        .route(
            "/loans/:id/handover/confirm",
            post(handlers::loans::handover_confirm),
        )
        .route(
            "/loans/:id/return/start",
            post(handlers::loans::return_start),
        )
        .route(
            "/loans/:id/return/confirm",
            post(handlers::loans::return_confirm),
        )
        .route("/loans/:id/cancel", post(handlers::loans::cancel))
        .route("/loans/:id/renew", post(handlers::loans::renew))
        .route(
            "/loans/:id/renew/approve",
            post(handlers::loans::renew_approve),
        )
        .route(
            "/loans/:id/renew/reject",
            post(handlers::loans::renew_reject),
        )
        .route(
            "/loans/:id/share-phone",
            post(handlers::loans::share_phone).delete(handlers::loans::unshare_phone),
        )
        .route("/loans/:id/ratings", post(handlers::loans::rate))
        .route("/payments/callback", get(handlers::payments::callback))
        .route(
            "/payments/mock/complete",
            post(handlers::payments::mock_complete),
        )
        .route("/conversations", get(handlers::chat::list_conversations))
        .route("/conversations/:id", get(handlers::chat::detail))
        .route(
            "/conversations/:id/messages",
            get(handlers::chat::list_messages).post(handlers::chat::send),
        )
        .route("/messages/:id/report", post(handlers::chat::report))
        .route("/ws/conversations/:id", get(handlers::chat::ws))
        .route("/notifications", get(handlers::notifications::list))
        .route(
            "/notifications/unread-count",
            get(handlers::notifications::unread_count),
        )
        .route(
            "/notifications/read-all",
            post(handlers::notifications::mark_all_read),
        )
        .route(
            "/notifications/:id/read",
            post(handlers::notifications::mark_read),
        )
        .route("/cities", get(handlers::reference::cities))
        .route("/categories", get(handlers::reference::categories))
        .route(
            "/references/authors",
            get(handlers::reference::suggest_authors),
        )
        .route(
            "/references/translators",
            get(handlers::reference::suggest_translators),
        )
        .route(
            "/references/publishers",
            get(handlers::reference::suggest_publishers),
        )
        .route("/references/works", get(handlers::reference::suggest_works))
        .route(
            "/settings/public",
            get(handlers::reference::settings_public),
        )
        .route("/users/:id", get(handlers::users::get_public))
        .route("/test/last-code", get(handlers::test_support::last_code))
        .route("/openapi.yaml", get(openapi_spec))
        .route("/openapi.yml", get(openapi_spec))
        .nest_service(
            "/docs",
            ServeDir::new(swagger_ui_dir()).append_index_html_on_directories(true),
        );

    let uploads = ServeDir::new(&state.config.storage_local_dir);

    let layers = ServiceBuilder::new()
        .layer(axum::middleware::from_fn(request_id::middleware))
        .layer(axum::middleware::from_fn_with_state(
            state.clone(),
            rate_limit::global,
        ))
        .layer(axum::middleware::from_fn_with_state(
            state.clone(),
            security_headers::middleware,
        ))
        .layer(axum::middleware::from_fn_with_state(
            state.clone(),
            csrf::middleware,
        ));

    Router::new()
        .route("/healthz", get(handlers::health::healthz))
        .route("/readyz", get(handlers::health::readyz))
        .nest_service("/uploads", uploads)
        .nest("/api/v1", api)
        .layer(layers)
        .layer(DefaultBodyLimit::max(6 * 1024 * 1024))
        .with_state(state)
}
