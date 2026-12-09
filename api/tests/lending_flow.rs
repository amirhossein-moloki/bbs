use std::sync::atomic::{AtomicU32, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

use axum::body::Body;
use axum::http::{header, HeaderMap, Method, Request, StatusCode};
use axum::Router;
use bss_api::config::{AppEnv, Config};
use bss_api::db;
use bss_api::jobs;
use bss_api::providers::sms::MockSms;
use bss_api::providers::storage::{MockStorage, StorageProvider};
use bss_api::routes;
use bss_api::state::AppState;
use chrono::{Duration, FixedOffset, Utc};
use http_body_util::BodyExt;
use migration::{Migrator, MigratorTrait};
use sea_orm::{ConnectionTrait, Statement, Value};
use serde_json::{json, Value as JsonValue};
use tower::ServiceExt;
use uuid::Uuid;

static MIGRATED: tokio::sync::OnceCell<()> = tokio::sync::OnceCell::const_new();
static PHONE_SEQ: AtomicU32 = AtomicU32::new(0);

fn test_config() -> Config {
    let _ = dotenvy::from_filename("../.env");
    let mut config = Config::from_env().expect("test environment is configured");
    config.app_env = AppEnv::Test;
    config.database_url =
        std::env::var("TEST_DATABASE_URL").expect("TEST_DATABASE_URL must be set");
    config.app_url = url::Url::parse("http://localhost:3000").unwrap();
    config.api_url = url::Url::parse("http://localhost:8080").unwrap();
    config.auto_migrate = false;
    config.cookie_secure = false;
    config.cookie_domain = None;
    config.storage_local_dir = std::env::temp_dir().join(format!("bss-test-{}", Uuid::now_v7()));
    config.rate_auth_per_minute = 10_000;
    config.rate_global_per_minute = 10_000;
    config.jobs_enabled = false;
    config
}

async fn setup() -> (Router, AppState) {
    let config = std::sync::Arc::new(test_config());
    let database = db::connect(&config).await.expect("test database");
    MIGRATED
        .get_or_init(|| async {
            Migrator::up(&database, None).await.expect("migrations");
        })
        .await;
    let sms = std::sync::Arc::new(MockSms::new());
    let storage = std::sync::Arc::new(MockStorage::new(&config));
    storage.ensure_ready().await.expect("storage ready");
    let state = AppState::new(database, config, sms, storage);
    (routes::build_router(state.clone()), state)
}

fn unique_phone() -> String {
    let seed = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .subsec_nanos();
    let seq = PHONE_SEQ.fetch_add(1, Ordering::Relaxed);
    format!("0913{:07}", (seed.wrapping_add(seq) % 10_000_000))
}

struct Reply {
    status: StatusCode,
    headers: HeaderMap,
    body: JsonValue,
}

impl Reply {
    fn error_code(&self) -> &str {
        self.body["error"]["code"].as_str().unwrap_or_default()
    }

    fn cookie_header(&self) -> Option<String> {
        let names = ["bss_at", "bss_rt", "bss_aa", "bss_ar"];
        let cookies: Vec<String> = self
            .headers
            .get_all(header::SET_COOKIE)
            .iter()
            .filter_map(|value| value.to_str().ok())
            .filter_map(|value| value.split(';').next())
            .filter(|pair| {
                names
                    .iter()
                    .any(|name| pair.starts_with(&format!("{name}=")))
            })
            .map(str::to_string)
            .collect();
        if cookies.is_empty() {
            None
        } else {
            Some(cookies.join("; "))
        }
    }
}

async fn send(router: &Router, request: Request<Body>) -> Reply {
    let response = router
        .clone()
        .oneshot(request)
        .await
        .expect("router response");
    let status = response.status();
    let headers = response.headers().clone();
    let bytes = response
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes();
    let body: JsonValue = if bytes.is_empty() {
        JsonValue::Null
    } else {
        serde_json::from_slice(&bytes).unwrap_or(JsonValue::Null)
    };
    Reply {
        status,
        headers,
        body,
    }
}

fn json_request(
    method: Method,
    path: &str,
    body: Option<JsonValue>,
    cookie: Option<&str>,
) -> Request<Body> {
    let mut builder = Request::builder()
        .method(method)
        .uri(path)
        .header("x-requested-with", "XMLHttpRequest")
        .header("origin", "http://localhost:3000")
        .header(header::CONTENT_TYPE, "application/json");
    if let Some(cookie) = cookie {
        builder = builder.header(header::COOKIE, cookie);
    }
    match body {
        Some(value) => builder.body(Body::from(value.to_string())).unwrap(),
        None => builder.body(Body::empty()).unwrap(),
    }
}

fn get(path: &str, cookie: Option<&str>) -> Request<Body> {
    let mut builder = Request::builder().method(Method::GET).uri(path);
    if let Some(cookie) = cookie {
        builder = builder.header(header::COOKIE, cookie);
    }
    builder.body(Body::empty()).unwrap()
}

struct Session {
    cookies: String,
    phone: String,
}

async fn register(router: &Router, state: &AppState) -> Session {
    let phone = unique_phone();
    let challenge = send(
        router,
        json_request(
            Method::POST,
            "/api/v1/auth/otp/request",
            Some(json!({ "phone": phone })),
            None,
        ),
    )
    .await;
    assert_eq!(challenge.status, StatusCode::OK, "{:?}", challenge.body);
    let code = state.sms.last_code_for_test(&phone).expect("otp code");
    let verified = send(
        router,
        json_request(
            Method::POST,
            "/api/v1/auth/otp/verify",
            Some(json!({
                "challenge_id": challenge.body["challenge_id"].as_str().unwrap(),
                "code": code,
            })),
            None,
        ),
    )
    .await;
    assert_eq!(verified.status, StatusCode::OK, "{:?}", verified.body);
    let cookies = verified.cookie_header().expect("cookies");

    let patched = send(
        router,
        json_request(
            Method::PATCH,
            "/api/v1/me",
            Some(json!({ "display_name": "کاربر امانت", "city_id": 1 })),
            Some(&cookies),
        ),
    )
    .await;
    assert_eq!(patched.status, StatusCode::OK, "{:?}", patched.body);
    Session { cookies, phone }
}

async fn create_book(router: &Router, owner: &Session, title: &str) -> Uuid {
    let reply = send(
        router,
        json_request(
            Method::POST,
            "/api/v1/books",
            Some(json!({
                "title": title,
                "author": "نویسنده تست",
                "category_id": 1,
                "condition": "good",
                "city_id": 1,
                "duration_days": 15,
            })),
            Some(&owner.cookies),
        ),
    )
    .await;
    assert_eq!(reply.status, StatusCode::CREATED, "{:?}", reply.body);
    reply.body["id"].as_str().unwrap().parse().unwrap()
}

async fn request_loan(router: &Router, borrower: &Session, book_id: Uuid) -> Uuid {
    let reply = send(
        router,
        json_request(
            Method::POST,
            &format!("/api/v1/books/{book_id}/requests"),
            None,
            Some(&borrower.cookies),
        ),
    )
    .await;
    assert_eq!(reply.status, StatusCode::CREATED, "{:?}", reply.body);
    reply.body["id"].as_str().unwrap().parse().unwrap()
}

async fn accept_request(router: &Router, owner: &Session, request_id: Uuid) -> Uuid {
    let reply = send(
        router,
        json_request(
            Method::POST,
            &format!("/api/v1/requests/{request_id}/accept"),
            None,
            Some(&owner.cookies),
        ),
    )
    .await;
    assert_eq!(reply.status, StatusCode::OK, "{:?}", reply.body);
    assert_eq!(reply.body["amount_irr"], 200_000);
    reply.body["loan_id"].as_str().unwrap().parse().unwrap()
}

async fn start_payment(router: &Router, borrower: &Session, loan_id: Uuid) -> String {
    let reply = send(
        router,
        json_request(
            Method::POST,
            &format!("/api/v1/loans/{loan_id}/payment"),
            None,
            Some(&borrower.cookies),
        ),
    )
    .await;
    assert_eq!(reply.status, StatusCode::OK, "{:?}", reply.body);
    assert_eq!(reply.body["amount_irr"], 200_000);
    reply.body["redirect_url"].as_str().unwrap().to_string()
}

fn callback_path(redirect_url: &str) -> String {
    let parsed = url::Url::parse(redirect_url).expect("callback url");
    match parsed.query() {
        Some(query) => format!("{}?{}", parsed.path(), query),
        None => parsed.path().to_string(),
    }
}

async fn hit_callback(router: &Router, redirect_url: &str) -> Reply {
    send(router, get(&callback_path(redirect_url), None)).await
}

async fn post_action(router: &Router, path: &str, cookie: &str) -> Reply {
    send(router, json_request(Method::POST, path, None, Some(cookie))).await
}

async fn post_code(router: &Router, path: &str, code: &str, cookie: &str) -> Reply {
    send(
        router,
        json_request(
            Method::POST,
            path,
            Some(json!({ "code": code })),
            Some(cookie),
        ),
    )
    .await
}

async fn exec(state: &AppState, sql: &str, values: Vec<Value>) {
    state
        .db
        .execute(Statement::from_sql_and_values(
            state.db.get_database_backend(),
            sql,
            values,
        ))
        .await
        .expect("sql execute");
}

async fn scalar(state: &AppState, sql: &str, values: Vec<Value>) -> i64 {
    let row = state
        .db
        .query_one(Statement::from_sql_and_values(
            state.db.get_database_backend(),
            sql,
            values,
        ))
        .await
        .expect("sql query")
        .expect("row");
    row.try_get::<i64>("", "value").expect("value")
}

async fn loan_status(router: &Router, cookie: &str, loan_id: Uuid) -> Reply {
    send(
        router,
        get(&format!("/api/v1/loans/{loan_id}"), Some(cookie)),
    )
    .await
}

async fn complete_loan(
    router: &Router,
    state: &AppState,
    owner: &Session,
    borrower: &Session,
    book_id: Uuid,
) -> Uuid {
    let request = request_loan(router, borrower, book_id).await;
    let loan = accept_request(router, owner, request).await;
    let redirect_url = start_payment(router, borrower, loan).await;
    let paid = hit_callback(router, &redirect_url).await;
    assert_eq!(paid.status, StatusCode::TEMPORARY_REDIRECT);

    let started = post_action(
        router,
        &format!("/api/v1/loans/{loan}/handover/start"),
        &owner.cookies,
    )
    .await;
    assert_eq!(started.status, StatusCode::OK, "{:?}", started.body);
    let handover_code = state.sms.last_code_for_test(&borrower.phone).expect("code");
    let handed = post_code(
        router,
        &format!("/api/v1/loans/{loan}/handover/confirm"),
        &handover_code,
        &owner.cookies,
    )
    .await;
    assert_eq!(handed.body["status"], "active", "{:?}", handed.body);

    let return_start = post_action(
        router,
        &format!("/api/v1/loans/{loan}/return/start"),
        &borrower.cookies,
    )
    .await;
    assert_eq!(return_start.status, StatusCode::OK);
    let return_code = state.sms.last_code_for_test(&owner.phone).expect("code");
    let completed = post_code(
        router,
        &format!("/api/v1/loans/{loan}/return/confirm"),
        &return_code,
        &borrower.cookies,
    )
    .await;
    assert_eq!(
        completed.body["status"], "completed",
        "{:?}",
        completed.body
    );
    loan
}

async fn submit_rating(router: &Router, cookie: &str, loan_id: Uuid, body: JsonValue) -> Reply {
    send(
        router,
        json_request(
            Method::POST,
            &format!("/api/v1/loans/{loan_id}/ratings"),
            Some(body),
            Some(cookie),
        ),
    )
    .await
}

fn tehran_due_date(duration_days: i64) -> String {
    let tehran = FixedOffset::east_opt(3 * 3600 + 1800).unwrap();
    (Utc::now().with_timezone(&tehran).date_naive() + Duration::days(duration_days)).to_string()
}

#[tokio::test]
async fn lending_lifecycle_payment_codes_refund_and_reminders() {
    let (router, state) = setup().await;
    let owner = register(&router, &state).await;
    let borrower = register(&router, &state).await;
    let book = create_book(&router, &owner, "کتاب چرخه کامل").await;
    let request = request_loan(&router, &borrower, book).await;
    let loan = accept_request(&router, &owner, request).await;

    // Payment: mock gateway redirects through the real callback.
    let redirect_url = start_payment(&router, &borrower, loan).await;
    assert!(redirect_url.contains("/api/v1/payments/callback?trackId="));
    let paid = hit_callback(&router, &redirect_url).await;
    assert_eq!(
        paid.status,
        StatusCode::TEMPORARY_REDIRECT,
        "{:?}",
        paid.body
    );
    let location = paid
        .headers
        .get(header::LOCATION)
        .and_then(|value| value.to_str().ok())
        .unwrap_or_default()
        .to_string();
    assert!(location.contains("status=paid"), "{location}");
    assert!(location.contains(&format!("loan={loan}")), "{location}");

    // Idempotent replay must not double-count money.
    let replay = hit_callback(&router, &redirect_url).await;
    assert_eq!(replay.status, StatusCode::TEMPORARY_REDIRECT);
    let fund_total = scalar(
        &state,
        "SELECT COALESCE(SUM(amount_irr), 0)::bigint AS value FROM fund_ledger WHERE loan_id = $1",
        vec![Value::from(loan)],
    )
    .await;
    let platform_total = scalar(
        &state,
        "SELECT COALESCE(SUM(amount_irr), 0)::bigint AS value FROM platform_ledger WHERE loan_id = $1",
        vec![Value::from(loan)],
    )
    .await;
    assert_eq!(fund_total, 150_000);
    assert_eq!(platform_total, 50_000);

    let detail = loan_status(&router, &borrower.cookies, loan).await;
    assert_eq!(detail.status, StatusCode::OK);
    assert_eq!(detail.body["status"], "awaiting_handover");
    assert_eq!(detail.body["payment"]["status"], "paid");
    assert_eq!(detail.body["actions"], json!(["cancel", "share_phone"]));
    assert!(detail.body["conversation_id"].as_str().is_some());

    // Pre-handover phone sharing is permitted and returns `{ "shared": bool }`.
    let share_on = post_action(
        &router,
        &format!("/api/v1/loans/{loan}/share-phone"),
        &borrower.cookies,
    )
    .await;
    assert_eq!(share_on.status, StatusCode::OK, "{:?}", share_on.body);
    assert_eq!(share_on.body["shared"], true);
    let share_off = send(
        &router,
        json_request(
            Method::DELETE,
            &format!("/api/v1/loans/{loan}/share-phone"),
            None,
            Some(&borrower.cookies),
        ),
    )
    .await;
    assert_eq!(share_off.status, StatusCode::OK, "{:?}", share_off.body);
    assert_eq!(share_off.body["shared"], false);

    // Handover code: owner starts, resend is rate limited by cooldown.
    let started = post_action(
        &router,
        &format!("/api/v1/loans/{loan}/handover/start"),
        &owner.cookies,
    )
    .await;
    assert_eq!(started.status, StatusCode::OK, "{:?}", started.body);
    assert_eq!(started.body["sent_to"], "borrower");
    assert_eq!(started.body["expires_in"], 600);

    let cooldown = post_action(
        &router,
        &format!("/api/v1/loans/{loan}/handover/start"),
        &owner.cookies,
    )
    .await;
    assert_eq!(cooldown.error_code(), "CODE_004");

    // Expired code is rejected.
    exec(
        &state,
        "UPDATE verification_codes SET expires_at = now() - interval '1 minute' \
         WHERE loan_id = $1 AND purpose = 'handover' AND consumed_at IS NULL",
        vec![Value::from(loan)],
    )
    .await;
    exec(
        &state,
        "UPDATE verification_codes SET created_at = now() - interval '3 minutes' \
         WHERE loan_id = $1 AND purpose = 'handover'",
        vec![Value::from(loan)],
    )
    .await;
    let handover_code = state.sms.last_code_for_test(&borrower.phone).expect("code");
    let expired = post_code(
        &router,
        &format!("/api/v1/loans/{loan}/handover/confirm"),
        &handover_code,
        &owner.cookies,
    )
    .await;
    assert_eq!(expired.error_code(), "CODE_002");

    // Fresh code, then burn five wrong attempts.
    let restarted = post_action(
        &router,
        &format!("/api/v1/loans/{loan}/handover/start"),
        &owner.cookies,
    )
    .await;
    assert_eq!(restarted.status, StatusCode::OK, "{:?}", restarted.body);
    for attempt in 1..=4 {
        let wrong = post_code(
            &router,
            &format!("/api/v1/loans/{loan}/handover/confirm"),
            "000000",
            &owner.cookies,
        )
        .await;
        assert_eq!(wrong.error_code(), "CODE_001", "attempt {attempt}");
    }
    let exhausted = post_code(
        &router,
        &format!("/api/v1/loans/{loan}/handover/confirm"),
        "000000",
        &owner.cookies,
    )
    .await;
    assert_eq!(exhausted.error_code(), "CODE_003");

    exec(
        &state,
        "UPDATE verification_codes SET created_at = now() - interval '3 minutes' \
         WHERE loan_id = $1 AND purpose = 'handover'",
        vec![Value::from(loan)],
    )
    .await;
    let restarted = post_action(
        &router,
        &format!("/api/v1/loans/{loan}/handover/start"),
        &owner.cookies,
    )
    .await;
    assert_eq!(restarted.status, StatusCode::OK, "{:?}", restarted.body);
    let handover_code = state.sms.last_code_for_test(&borrower.phone).expect("code");
    let confirmed = post_code(
        &router,
        &format!("/api/v1/loans/{loan}/handover/confirm"),
        &handover_code,
        &owner.cookies,
    )
    .await;
    assert_eq!(confirmed.status, StatusCode::OK, "{:?}", confirmed.body);
    assert_eq!(confirmed.body["status"], "active");
    assert_eq!(confirmed.body["due_date"], tehran_due_date(15));

    // Reminders are idempotent per loan and event key.
    exec(
        &state,
        "UPDATE loans SET due_date = $2::date WHERE id = $1",
        vec![Value::from(loan), Value::from(tehran_due_date(2))],
    )
    .await;
    jobs::run_once(&state).await;
    let reminders_after_first = scalar(
        &state,
        "SELECT COUNT(*)::bigint AS value FROM loan_events \
         WHERE loan_id = $1 AND event_key = 'reminder_due_2'",
        vec![Value::from(loan)],
    )
    .await;
    assert_eq!(reminders_after_first, 1);
    jobs::run_once(&state).await;
    let reminders_after_second = scalar(
        &state,
        "SELECT COUNT(*)::bigint AS value FROM loan_events \
         WHERE loan_id = $1 AND event_key = 'reminder_due_2'",
        vec![Value::from(loan)],
    )
    .await;
    assert_eq!(reminders_after_second, 1);

    // Return flow completes the loan.
    let return_start = post_action(
        &router,
        &format!("/api/v1/loans/{loan}/return/start"),
        &borrower.cookies,
    )
    .await;
    assert_eq!(
        return_start.status,
        StatusCode::OK,
        "{:?}",
        return_start.body
    );
    assert_eq!(return_start.body["sent_to"], "owner");
    let return_code = state.sms.last_code_for_test(&owner.phone).expect("code");
    let completed = post_code(
        &router,
        &format!("/api/v1/loans/{loan}/return/confirm"),
        &return_code,
        &borrower.cookies,
    )
    .await;
    assert_eq!(completed.status, StatusCode::OK, "{:?}", completed.body);
    assert_eq!(completed.body["status"], "completed");

    let detail = loan_status(&router, &borrower.cookies, loan).await;
    assert_eq!(detail.body["status"], "completed");
    assert_eq!(detail.body["can_rate"], true);
    assert_eq!(detail.body["my_rating_submitted"], false);
}

#[tokio::test]
async fn cancel_after_payment_reverses_ledgers_once() {
    let (router, state) = setup().await;
    let owner = register(&router, &state).await;
    let borrower = register(&router, &state).await;
    let book = create_book(&router, &owner, "کتاب لغو با بازپرداخت").await;
    let request = request_loan(&router, &borrower, book).await;
    let loan = accept_request(&router, &owner, request).await;
    let redirect_url = start_payment(&router, &borrower, loan).await;
    let paid = hit_callback(&router, &redirect_url).await;
    assert_eq!(paid.status, StatusCode::TEMPORARY_REDIRECT);

    let cancelled = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/loans/{loan}/cancel"),
            Some(json!({ "reason": "free text reason" })),
            Some(&borrower.cookies),
        ),
    )
    .await;
    assert_eq!(cancelled.error_code(), "VALIDATION_001");

    let cancelled = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/loans/{loan}/cancel"),
            Some(json!({ "reason": "mutual", "note": "توافق دو طرف" })),
            Some(&borrower.cookies),
        ),
    )
    .await;
    assert_eq!(cancelled.status, StatusCode::OK, "{:?}", cancelled.body);
    assert_eq!(cancelled.body["status"], "cancelled");
    assert_eq!(cancelled.body["refund_status"], "completed");

    let fund_total = scalar(
        &state,
        "SELECT COALESCE(SUM(amount_irr), 0)::bigint AS value FROM fund_ledger WHERE loan_id = $1",
        vec![Value::from(loan)],
    )
    .await;
    let platform_total = scalar(
        &state,
        "SELECT COALESCE(SUM(amount_irr), 0)::bigint AS value FROM platform_ledger WHERE loan_id = $1",
        vec![Value::from(loan)],
    )
    .await;
    assert_eq!(fund_total, 0);
    assert_eq!(platform_total, 0);
    let payment_status = state
        .db
        .query_one(Statement::from_sql_and_values(
            state.db.get_database_backend(),
            "SELECT status AS value FROM payments WHERE loan_id = $1 ORDER BY created_at DESC LIMIT 1",
            vec![Value::from(loan)],
        ))
        .await
        .unwrap()
        .unwrap();
    assert_eq!(
        payment_status.try_get::<String>("", "value").unwrap(),
        "refunded"
    );

    let loan_after_cancel = loan_status(&router, &borrower.cookies, loan).await;
    assert_eq!(loan_after_cancel.status, StatusCode::OK);
    assert_eq!(loan_after_cancel.body["status"], "cancelled");
    assert_eq!(loan_after_cancel.body["payment"]["status"], "refunded");
    assert_eq!(loan_after_cancel.body["refund_status"], "refunded");

    let again = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/loans/{loan}/cancel"),
            Some(json!({ "reason": "other" })),
            Some(&borrower.cookies),
        ),
    )
    .await;
    assert_eq!(again.error_code(), "REQ_005");

    // Unpaid cancellation cancels the pending payment and owes no refund.
    let book2 = create_book(&router, &owner, "کتاب لغو بدون پرداخت").await;
    let request2 = request_loan(&router, &borrower, book2).await;
    let loan2 = accept_request(&router, &owner, request2).await;
    let cancelled2 = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/loans/{loan2}/cancel"),
            Some(json!({ "reason": "no_show" })),
            Some(&owner.cookies),
        ),
    )
    .await;
    assert_eq!(cancelled2.status, StatusCode::OK, "{:?}", cancelled2.body);
    assert_eq!(cancelled2.body["refund_status"], "none");
    let pending_status = state
        .db
        .query_one(Statement::from_sql_and_values(
            state.db.get_database_backend(),
            "SELECT status AS value FROM payments WHERE loan_id = $1 LIMIT 1",
            vec![Value::from(loan2)],
        ))
        .await
        .unwrap()
        .unwrap();
    assert_eq!(
        pending_status.try_get::<String>("", "value").unwrap(),
        "cancelled"
    );
}

#[tokio::test]
async fn expiry_jobs_expire_unpaid_loans_and_stale_requests() {
    let (router, state) = setup().await;
    let owner = register(&router, &state).await;
    let borrower = register(&router, &state).await;
    let book = create_book(&router, &owner, "کتاب انقضای پرداخت").await;
    let request = request_loan(&router, &borrower, book).await;
    let loan = accept_request(&router, &owner, request).await;

    exec(
        &state,
        "UPDATE payments SET status = 'failed' WHERE loan_id = $1",
        vec![Value::from(loan)],
    )
    .await;
    exec(
        &state,
        "UPDATE loans SET payment_deadline_at = now() - interval '1 hour' WHERE id = $1",
        vec![Value::from(loan)],
    )
    .await;
    jobs::run_once(&state).await;
    let expired = loan_status(&router, &borrower.cookies, loan).await;
    assert_eq!(expired.body["status"], "expired", "{:?}", expired.body);

    let book2 = create_book(&router, &owner, "کتاب درخواست منقضی").await;
    let stale_request = request_loan(&router, &borrower, book2).await;
    exec(
        &state,
        "UPDATE loan_requests SET created_at = now() - interval '49 hours' WHERE id = $1",
        vec![Value::from(stale_request)],
    )
    .await;
    jobs::run_once(&state).await;
    let request_view = send(
        &router,
        get(
            &format!("/api/v1/requests/{stale_request}"),
            Some(&borrower.cookies),
        ),
    )
    .await;
    assert_eq!(request_view.status, StatusCode::OK);
    assert_eq!(request_view.body["status"], "expired");
}

#[tokio::test]
async fn ratings_rules_once_per_side_window_and_profile() {
    let (router, state) = setup().await;
    let owner = register(&router, &state).await;
    let borrower = register(&router, &state).await;
    let stranger = register(&router, &state).await;
    let book = create_book(&router, &owner, "کتاب امتیازدهی").await;
    let request = request_loan(&router, &borrower, book).await;
    let loan = accept_request(&router, &owner, request).await;
    let redirect_url = start_payment(&router, &borrower, loan).await;
    let paid = hit_callback(&router, &redirect_url).await;
    assert_eq!(paid.status, StatusCode::TEMPORARY_REDIRECT);
    let started = post_action(
        &router,
        &format!("/api/v1/loans/{loan}/handover/start"),
        &owner.cookies,
    )
    .await;
    assert_eq!(started.status, StatusCode::OK);
    let handover_code = state.sms.last_code_for_test(&borrower.phone).expect("code");
    let handed = post_code(
        &router,
        &format!("/api/v1/loans/{loan}/handover/confirm"),
        &handover_code,
        &owner.cookies,
    )
    .await;
    assert_eq!(handed.body["status"], "active");

    // Rating is blocked before completion (RATE_001) and validates input first.
    let early = submit_rating(
        &router,
        &borrower.cookies,
        loan,
        json!({ "stars": 5, "comment": null }),
    )
    .await;
    assert_eq!(early.error_code(), "RATE_001");
    let zero_stars = submit_rating(
        &router,
        &borrower.cookies,
        loan,
        json!({ "stars": 0, "comment": null }),
    )
    .await;
    assert_eq!(zero_stars.error_code(), "VALIDATION_001");
    let long_comment = submit_rating(
        &router,
        &borrower.cookies,
        loan,
        json!({ "stars": 4, "comment": "الف".repeat(501) }),
    )
    .await;
    assert_eq!(long_comment.error_code(), "RATE_004");
    let foreign = submit_rating(
        &router,
        &stranger.cookies,
        loan,
        json!({ "stars": 5, "comment": null }),
    )
    .await;
    assert_eq!(foreign.error_code(), "NOT_FOUND_001");

    // Complete the loan, then both sides rate exactly once.
    let return_start = post_action(
        &router,
        &format!("/api/v1/loans/{loan}/return/start"),
        &borrower.cookies,
    )
    .await;
    assert_eq!(return_start.status, StatusCode::OK);
    let return_code = state.sms.last_code_for_test(&owner.phone).expect("code");
    let completed = post_code(
        &router,
        &format!("/api/v1/loans/{loan}/return/confirm"),
        &return_code,
        &borrower.cookies,
    )
    .await;
    assert_eq!(completed.body["status"], "completed");

    let from_borrower = submit_rating(
        &router,
        &borrower.cookies,
        loan,
        json!({ "stars": 4, "comment": "کتاب سالم و تحویل به‌موقع" }),
    )
    .await;
    assert_eq!(
        from_borrower.status,
        StatusCode::CREATED,
        "{:?}",
        from_borrower.body
    );
    assert_eq!(from_borrower.body["stars"], 4);
    assert_eq!(from_borrower.body["comment"], "کتاب سالم و تحویل به‌موقع");
    let owner_id: Uuid = from_borrower.body["ratee_id"]
        .as_str()
        .expect("ratee id")
        .parse()
        .expect("uuid");

    let duplicate = submit_rating(
        &router,
        &borrower.cookies,
        loan,
        json!({ "stars": 5, "comment": null }),
    )
    .await;
    assert_eq!(duplicate.error_code(), "RATE_002");

    let from_owner = submit_rating(
        &router,
        &owner.cookies,
        loan,
        json!({ "stars": 5, "comment": null }),
    )
    .await;
    assert_eq!(
        from_owner.status,
        StatusCode::CREATED,
        "{:?}",
        from_owner.body
    );
    let borrower_id = borrower_id_of(&state, &borrower.phone).await;
    assert_eq!(
        from_owner.body["ratee_id"]
            .as_str()
            .map(|value| value.to_string()),
        Some(borrower_id.to_string())
    );

    let detail = loan_status(&router, &owner.cookies, loan).await;
    assert_eq!(detail.body["can_rate"], false);
    assert_eq!(detail.body["my_rating_submitted"], true);

    // Public profile shows the new rating and the average.
    let profile = send(&router, get(&format!("/api/v1/users/{owner_id}"), None)).await;
    assert_eq!(profile.status, StatusCode::OK);
    assert_eq!(profile.body["stats"]["rating_count"], 1);
    assert_eq!(profile.body["stats"]["avg_rating"], 4.0);
    assert_eq!(profile.body["ratings"].as_array().map(Vec::len), Some(1));
    assert_eq!(
        profile.body["ratings"][0]["comment"],
        "کتاب سالم و تحویل به‌موقع"
    );

    // The ratee receives exactly one rating notification.
    let notifications = scalar(
        &state,
        "SELECT COUNT(*)::bigint AS value FROM notifications \
         WHERE user_id = $1 AND type = 'rating_received'",
        vec![Value::from(owner_id)],
    )
    .await;
    assert_eq!(notifications, 1);

    // A second loan completed outside the 30-day window is RATE_003.
    let book2 = create_book(&router, &owner, "کتاب مهلت امتیاز").await;
    let loan2 = complete_loan(&router, &state, &owner, &borrower, book2).await;
    exec(
        &state,
        "UPDATE loans SET returned_at = now() - interval '31 days' WHERE id = $1",
        vec![Value::from(loan2)],
    )
    .await;
    let late = submit_rating(
        &router,
        &borrower.cookies,
        loan2,
        json!({ "stars": 5, "comment": null }),
    )
    .await;
    assert_eq!(late.error_code(), "RATE_003");
}

async fn borrower_id_of(state: &AppState, phone: &str) -> Uuid {
    let row = state
        .db
        .query_one(Statement::from_sql_and_values(
            state.db.get_database_backend(),
            "SELECT id FROM users WHERE phone = $1",
            vec![Value::from(phone)],
        ))
        .await
        .expect("user query")
        .expect("user row");
    row.try_get::<Uuid>("", "id").expect("user id")
}
