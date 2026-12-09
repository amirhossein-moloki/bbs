use std::collections::HashMap;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

use axum::body::Body;
use axum::http::{header, HeaderMap, Method, Request, StatusCode};
use axum::Router;
use bss_api::config::{AppEnv, Config};
use bss_api::db;
use bss_api::providers::sms::MockSms;
use bss_api::providers::storage::{MockStorage, StorageProvider};
use bss_api::repositories::admins;
use bss_api::routes;
use bss_api::state::AppState;
use http_body_util::BodyExt;
use migration::{Migrator, MigratorTrait};
use serde_json::{json, Value};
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
    config
}

async fn setup() -> (Router, AppState) {
    setup_with(|_| {}).await
}

async fn setup_with(mutate: impl FnOnce(&mut Config)) -> (Router, AppState) {
    let mut config = test_config();
    mutate(&mut config);
    let config = std::sync::Arc::new(config);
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
    format!("0912{:07}", (seed.wrapping_add(seq) % 10_000_000))
}

struct Reply {
    status: StatusCode,
    headers: HeaderMap,
    body: Value,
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
    let body: Value = if bytes.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&bytes).unwrap_or(Value::Null)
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
    body: Option<Value>,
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

async fn request_otp(router: &Router, phone: &str) -> String {
    let reply = send(
        router,
        json_request(
            Method::POST,
            "/api/v1/auth/otp/request",
            Some(json!({"phone": phone})),
            None,
        ),
    )
    .await;
    assert_eq!(reply.status, StatusCode::OK, "{:?}", reply.body);
    reply.body["challenge_id"].as_str().unwrap().to_string()
}

async fn code_for(state: &AppState, phone: &str) -> String {
    state.sms.last_code_for_test(phone).expect("mock sms code")
}

async fn login(router: &Router, state: &AppState, phone: &str) -> String {
    let challenge = request_otp(router, phone).await;
    let code = code_for(state, phone).await;
    let reply = send(
        router,
        json_request(
            Method::POST,
            "/api/v1/auth/otp/verify",
            Some(json!({"challenge_id": challenge, "code": code})),
            None,
        ),
    )
    .await;
    assert_eq!(reply.status, StatusCode::OK, "{:?}", reply.body);
    reply.cookie_header().expect("user cookies")
}

#[tokio::test]
async fn skip_otp_accepts_fixed_code_for_live_challenge() {
    let (router, _state) = setup_with(|config| config.skip_otp = true).await;
    let phone = unique_phone();
    let challenge = request_otp(&router, &phone).await;

    let verified = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/auth/otp/verify",
            Some(json!({"challenge_id": challenge, "code": "000000"})),
            None,
        ),
    )
    .await;
    assert_eq!(verified.status, StatusCode::OK, "{:?}", verified.body);
    assert!(verified.cookie_header().is_some());
}

#[tokio::test]
async fn otp_login_profile_and_avatar_flow() {
    let (router, state) = setup().await;
    let phone = unique_phone();

    let challenge = request_otp(&router, &phone).await;
    let code = code_for(&state, &phone).await;

    let wrong = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/auth/otp/verify",
            Some(json!({"challenge_id": challenge, "code": "000000"})),
            None,
        ),
    )
    .await;
    assert_eq!(wrong.status, StatusCode::BAD_REQUEST);
    assert_eq!(wrong.error_code(), "AUTH_003");

    let verified = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/auth/otp/verify",
            Some(json!({"challenge_id": challenge, "code": code})),
            None,
        ),
    )
    .await;
    assert_eq!(verified.status, StatusCode::OK, "{:?}", verified.body);
    assert_eq!(verified.body["onboarded"], Value::Bool(false));
    assert_eq!(
        verified.body["user"]["phone"],
        Value::String("0912***".to_string() + &phone[7..])
    );
    let cookies = verified.cookie_header().expect("cookies set");

    let me = send(&router, get("/api/v1/me", Some(&cookies))).await;
    assert_eq!(me.status, StatusCode::OK);
    assert_eq!(me.body["status"], "pending_profile");

    let patched = send(
        &router,
        json_request(
            Method::PATCH,
            "/api/v1/me",
            Some(json!({"display_name": "کاربر تست", "city_id": 1, "bio": "سلام"})),
            Some(&cookies),
        ),
    )
    .await;
    assert_eq!(patched.status, StatusCode::OK, "{:?}", patched.body);
    assert_eq!(patched.body["status"], "active");
    assert_eq!(patched.body["city"]["id"], 1);

    let png: Vec<u8> = base64_decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    );
    let boundary = "bssboundary";
    let mut multipart = Vec::new();
    multipart.extend_from_slice(
        format!(
            "--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.png\"\r\nContent-Type: image/png\r\n\r\n"
        )
        .as_bytes(),
    );
    multipart.extend_from_slice(&png);
    multipart.extend_from_slice(format!("\r\n--{boundary}--\r\n").as_bytes());

    let upload = send(
        &router,
        Request::builder()
            .method(Method::POST)
            .uri("/api/v1/me/avatar")
            .header("x-requested-with", "XMLHttpRequest")
            .header("origin", "http://localhost:3000")
            .header(
                header::CONTENT_TYPE,
                format!("multipart/form-data; boundary={boundary}"),
            )
            .header(header::COOKIE, &cookies)
            .body(Body::from(multipart))
            .unwrap(),
    )
    .await;
    assert_eq!(upload.status, StatusCode::OK, "{:?}", upload.body);
    let avatar_url = upload.body["avatar_url"].as_str().unwrap().to_string();
    let path = avatar_url
        .split_once("/uploads")
        .map(|(_, rest)| format!("/uploads{rest}"))
        .expect("avatar url");
    let image = send(&router, get(&path, None)).await;
    assert_eq!(image.status, StatusCode::OK);
}

#[tokio::test]
async fn refresh_rotation_and_reuse_revokes_session() {
    let (router, state) = setup().await;
    let phone = unique_phone();
    let cookies = login(&router, &state, &phone).await;

    let refreshed = send(
        &router,
        json_request(Method::POST, "/api/v1/auth/refresh", None, Some(&cookies)),
    )
    .await;
    assert_eq!(refreshed.status, StatusCode::OK, "{:?}", refreshed.body);
    let rotated = refreshed.cookie_header().expect("rotated cookies");

    let reuse = send(
        &router,
        json_request(Method::POST, "/api/v1/auth/refresh", None, Some(&cookies)),
    )
    .await;
    assert_eq!(reuse.status, StatusCode::UNAUTHORIZED);
    assert_eq!(reuse.error_code(), "AUTH_007");

    let me = send(&router, get("/api/v1/me", Some(&rotated))).await;
    assert_eq!(me.status, StatusCode::UNAUTHORIZED);
    assert_eq!(me.error_code(), "AUTH_007");
}

#[tokio::test]
async fn csrf_and_auth_are_enforced() {
    let (router, _state) = setup().await;

    let csrf = send(
        &router,
        Request::builder()
            .method(Method::POST)
            .uri("/api/v1/auth/otp/request")
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(json!({"phone": "09121110009"}).to_string()))
            .unwrap(),
    )
    .await;
    assert_eq!(csrf.status, StatusCode::FORBIDDEN);
    assert_eq!(csrf.error_code(), "AUTH_009");

    let anonymous = send(&router, get("/api/v1/me", None)).await;
    assert_eq!(anonymous.status, StatusCode::UNAUTHORIZED);
    assert_eq!(anonymous.error_code(), "AUTH_007");
}

#[tokio::test]
async fn expired_otp_is_gone() {
    let (router, state) = setup().await;
    let phone = unique_phone();
    let challenge = request_otp(&router, &phone).await;
    let code = code_for(&state, &phone).await;

    use sea_orm::{ConnectionTrait, Statement};
    state
        .db
        .execute(Statement::from_string(
            state.db.get_database_backend(),
            format!(
                "UPDATE otp_challenges SET expires_at = now() - interval '1 minute' WHERE id = '{}'",
                challenge
            ),
        ))
        .await
        .expect("expire challenge");

    let reply = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/auth/otp/verify",
            Some(json!({"challenge_id": challenge, "code": code})),
            None,
        ),
    )
    .await;
    assert_eq!(reply.status, StatusCode::GONE);
    assert_eq!(reply.error_code(), "AUTH_002");
}

#[tokio::test]
async fn admin_login_requires_admin_account() {
    let (router, state) = setup().await;
    let admin_phone = unique_phone();
    admins::insert(
        &state.db,
        admin_phone.clone(),
        "Test Admin".to_string(),
        "admin".to_string(),
    )
    .await
    .expect("insert admin");

    let challenge = request_otp(&router, &admin_phone).await;
    let code = code_for(&state, &admin_phone).await;
    let verified = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/admin/auth/otp/verify",
            Some(json!({"challenge_id": challenge, "code": code})),
            None,
        ),
    )
    .await;
    assert_eq!(verified.status, StatusCode::OK, "{:?}", verified.body);
    assert_eq!(verified.body["admin"]["role"], "admin");
    let admin_cookies = verified.cookie_header().expect("admin cookies");

    let me = send(&router, get("/api/v1/admin/me", Some(&admin_cookies))).await;
    assert_eq!(me.status, StatusCode::OK);
    assert_eq!(me.body["name"], "Test Admin");

    let outsider = unique_phone();
    let challenge = request_otp(&router, &outsider).await;
    let code = code_for(&state, &outsider).await;
    let denied = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/admin/auth/otp/verify",
            Some(json!({"challenge_id": challenge, "code": code})),
            None,
        ),
    )
    .await;
    assert_eq!(denied.status, StatusCode::FORBIDDEN);
    assert_eq!(denied.error_code(), "AUTH_008");
}

fn base64_decode(input: &str) -> Vec<u8> {
    const TABLE: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut values = HashMap::new();
    for (index, byte) in TABLE.iter().enumerate() {
        values.insert(*byte, index as u8);
    }
    let mut out = Vec::new();
    let mut buffer: u32 = 0;
    let mut bits = 0u32;
    for byte in input.bytes().filter(|b| *b != b'=') {
        let Some(value) = values.get(&byte) else {
            continue;
        };
        buffer = (buffer << 6) | u32::from(*value);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((buffer >> bits) as u8);
        }
    }
    out
}

const PNG_1X1: &str = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

async fn onboard(router: &Router, state: &AppState, phone: &str) -> String {
    let cookies = login(router, state, phone).await;
    let reply = send(
        router,
        json_request(
            Method::PATCH,
            "/api/v1/me",
            Some(json!({ "display_name": "کاربر تست", "city_id": 1 })),
            Some(&cookies),
        ),
    )
    .await;
    assert_eq!(reply.status, StatusCode::OK, "{:?}", reply.body);
    cookies
}

async fn first_category_id(router: &Router) -> i64 {
    let reply = send(router, get("/api/v1/categories", None)).await;
    assert_eq!(reply.status, StatusCode::OK, "{:?}", reply.body);
    reply.body["data"][0]["id"].as_i64().expect("category id")
}

async fn create_book(router: &Router, cookies: &str, title: &str) -> Value {
    let category_id = first_category_id(router).await;
    let reply = send(
        router,
        json_request(
            Method::POST,
            "/api/v1/books",
            Some(json!({
                "title": title,
                "author": "نویسنده تست",
                "category_id": category_id,
                "condition": "good",
                "city_id": 1,
                "description": "توضیح تست",
                "estimated_value_irr": 3_000_000,
                "duration_days": 30
            })),
            Some(cookies),
        ),
    )
    .await;
    assert_eq!(reply.status, StatusCode::CREATED, "{:?}", reply.body);
    reply.body
}

fn multipart_image(path: &str, cookie: &str, bytes: &[u8]) -> Request<Body> {
    let boundary = "bssboundary";
    let mut body = Vec::new();
    body.extend_from_slice(
        format!(
            "--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.png\"\r\nContent-Type: image/png\r\n\r\n"
        )
        .as_bytes(),
    );
    body.extend_from_slice(bytes);
    body.extend_from_slice(format!("\r\n--{boundary}--\r\n").as_bytes());
    Request::builder()
        .method(Method::POST)
        .uri(path)
        .header("x-requested-with", "XMLHttpRequest")
        .header("origin", "http://localhost:3000")
        .header(
            header::CONTENT_TYPE,
            format!("multipart/form-data; boundary={boundary}"),
        )
        .header(header::COOKIE, cookie)
        .body(Body::from(body))
        .unwrap()
}

async fn add_cover(router: &Router, cookies: &str, book_id: &str) {
    let reply = send(
        router,
        multipart_image(
            &format!("/api/v1/books/{book_id}/images"),
            cookies,
            &base64_decode(PNG_1X1),
        ),
    )
    .await;
    assert_eq!(reply.status, StatusCode::CREATED, "{:?}", reply.body);
    assert_eq!(reply.body["is_cover"], Value::Bool(true));
}

#[tokio::test]
async fn book_crud_images_and_search_flow() {
    let (router, state) = setup().await;
    let owner_phone = unique_phone();
    let owner = onboard(&router, &state, &owner_phone).await;

    let marker = Uuid::now_v7().simple().to_string();
    let title = format!("Integration{marker} Handbook");
    let created = create_book(&router, &owner, &title).await;
    let book_id = created["id"].as_str().unwrap().to_string();
    assert_eq!(created["status"], "active");
    assert_eq!(created["availability"], "available");
    assert_eq!(created["is_owner"], Value::Bool(true));

    let search = send(
        &router,
        get(&format!("/api/v1/books?q=integration{marker}"), None),
    )
    .await;
    assert_eq!(search.status, StatusCode::OK, "{:?}", search.body);
    let found = search.body["data"]
        .as_array()
        .unwrap()
        .iter()
        .any(|item| item["id"] == Value::String(book_id.clone()));
    assert!(found, "created book must be searchable: {:?}", search.body);

    // Bibliography fields: optional at create, searchable, clearable on update.
    let category_id = first_category_id(&router).await;
    let translated = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/books",
            Some(json!({
                "title": format!("کتاب ترجمه‌شده {marker}"),
                "author": "نویسندهٔ خارجی",
                "translator": "مترجم نمونه",
                "publisher": "نشر نمونه",
                "category_id": category_id,
                "condition": "good",
                "city_id": 1,
                "duration_days": 15
            })),
            Some(owner.as_str()),
        ),
    )
    .await;
    assert_eq!(
        translated.status,
        StatusCode::CREATED,
        "{:?}",
        translated.body
    );
    let translated_id = translated.body["id"].as_str().unwrap().to_string();
    assert_eq!(translated.body["translator"], "مترجم نمونه");
    assert_eq!(translated.body["publisher"], "نشر نمونه");

    let by_translator = send(
        &router,
        get(
            "/api/v1/books?q=%D9%85%D8%AA%D8%B1%D8%AC%D9%85%20%D9%86%D9%85%D9%88%D9%86%D9%87",
            None,
        ),
    )
    .await;
    assert_eq!(by_translator.status, StatusCode::OK);
    assert!(by_translator.body["data"]
        .as_array()
        .unwrap()
        .iter()
        .any(|item| item["id"] == Value::String(translated_id.clone())));

    let cleared = send(
        &router,
        json_request(
            Method::PATCH,
            &format!("/api/v1/books/{translated_id}"),
            Some(json!({ "translator": null })),
            Some(owner.as_str()),
        ),
    )
    .await;
    assert_eq!(cleared.status, StatusCode::OK, "{:?}", cleared.body);
    assert_eq!(
        cleared.body["translator"],
        Value::Null,
        "{:?}",
        cleared.body
    );
    assert_eq!(cleared.body["publisher"], "نشر نمونه");

    // References: ISBN validation/normalization, in-system catalog suggestions.
    sea_orm::ConnectionTrait::execute(
        &state.db,
        sea_orm::Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "DELETE FROM works WHERE title_norm LIKE 'reference work%';".to_string(),
        ),
    )
    .await
    .expect("cleanup suggestion works");
    let anon_suggest = send(&router, get("/api/v1/references/authors?q=a", None)).await;
    assert_eq!(anon_suggest.status, StatusCode::UNAUTHORIZED);
    let isbn_book = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/books",
            Some(json!({
                "title": format!("Reference Work {marker}"),
                "author": "Reference Author",
                "publisher": "Reference Pub",
                "isbn": "978-0-306-40615-7",
                "category_id": category_id,
                "condition": "good",
                "city_id": 1,
                "duration_days": 15
            })),
            Some(owner.as_str()),
        ),
    )
    .await;
    assert_eq!(
        isbn_book.status,
        StatusCode::CREATED,
        "{:?}",
        isbn_book.body
    );
    assert_eq!(isbn_book.body["isbn"], "9780306406157");

    let by_isbn = send(&router, get("/api/v1/books?q=9780306406157", None)).await;
    assert_eq!(by_isbn.status, StatusCode::OK);
    assert!(by_isbn.body["data"]
        .as_array()
        .unwrap()
        .iter()
        .any(|item| item["title"] == json!(format!("Reference Work {marker}"))));

    let bad_isbn = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/books",
            Some(json!({
                "title": format!("Bad Isbn {marker}"),
                "author": "Reference Author",
                "isbn": "9780306406158",
                "category_id": category_id,
                "condition": "good",
                "city_id": 1,
                "duration_days": 15
            })),
            Some(owner.as_str()),
        ),
    )
    .await;
    assert_eq!(
        bad_isbn.status,
        StatusCode::BAD_REQUEST,
        "{:?}",
        bad_isbn.body
    );
    assert_eq!(bad_isbn.body["error"]["code"], "VALIDATION_001");
    assert_eq!(
        bad_isbn.body["error"]["details"]["fields"][0]["field"],
        "isbn"
    );

    let isbn10_book = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/books",
            Some(json!({
                "title": format!("Reference Work 2 {marker}"),
                "author": "Reference Author",
                "isbn": "0-306-40615-2",
                "category_id": category_id,
                "condition": "good",
                "city_id": 1,
                "duration_days": 15
            })),
            Some(owner.as_str()),
        ),
    )
    .await;
    assert_eq!(
        isbn10_book.status,
        StatusCode::CREATED,
        "{:?}",
        isbn10_book.body
    );
    assert_eq!(isbn10_book.body["isbn"], "9780306406157");

    let authors_suggest = send(
        &router,
        get(
            "/api/v1/references/authors?q=Reference%20Author",
            Some(owner.as_str()),
        ),
    )
    .await;
    assert_eq!(
        authors_suggest.status,
        StatusCode::OK,
        "{:?}",
        authors_suggest.body
    );
    assert!(authors_suggest
        .body
        .as_array()
        .unwrap()
        .iter()
        .any(|item| { item["name"] == json!("Reference Author") }));

    let works_suggest = send(
        &router,
        get(
            "/api/v1/references/works?q=Reference%20Work",
            Some(owner.as_str()),
        ),
    )
    .await;
    assert_eq!(
        works_suggest.status,
        StatusCode::OK,
        "{:?}",
        works_suggest.body
    );
    assert!(
        works_suggest.body.as_array().unwrap().iter().any(|item| {
            item["title"] == json!(format!("Reference Work {marker}"))
                && item["author"] == "Reference Author"
                && item["publisher"] == "Reference Pub"
        }),
        "{:?}",
        works_suggest.body
    );

    let cleared_isbn = send(
        &router,
        json_request(
            Method::PATCH,
            &format!("/api/v1/books/{}", isbn10_book.body["id"].as_str().unwrap()),
            Some(json!({ "isbn": null })),
            Some(owner.as_str()),
        ),
    )
    .await;
    assert_eq!(
        cleared_isbn.status,
        StatusCode::OK,
        "{:?}",
        cleared_isbn.body
    );
    assert_eq!(cleared_isbn.body["isbn"], Value::Null);

    let anonymous = send(&router, get(&format!("/api/v1/books/{book_id}"), None)).await;
    assert_eq!(anonymous.status, StatusCode::OK);
    assert_eq!(anonymous.body["is_owner"], Value::Bool(false));

    let owner_id = created["owner_id"].as_str().unwrap().to_string();
    let public_profile = send(&router, get(&format!("/api/v1/users/{owner_id}"), None)).await;
    assert_eq!(
        public_profile.status,
        StatusCode::OK,
        "{:?}",
        public_profile.body
    );
    assert_eq!(public_profile.body["display_name"], "کاربر تست");
    assert!(public_profile.body.get("phone").is_none());
    assert!(public_profile.body["ratings"]
        .as_array()
        .unwrap()
        .is_empty());

    add_cover(&router, &owner, &book_id).await;
    let detail = send(&router, get(&format!("/api/v1/books/{book_id}"), None)).await;
    let images = detail.body["images"].as_array().unwrap();
    assert_eq!(images.len(), 1);
    let image_id = images[0]["id"].as_str().unwrap().to_string();

    let last_image = send(
        &router,
        json_request(
            Method::DELETE,
            &format!("/api/v1/books/{book_id}/images/{image_id}"),
            None,
            Some(&owner),
        ),
    )
    .await;
    assert_eq!(last_image.status, StatusCode::BAD_REQUEST);
    assert_eq!(last_image.error_code(), "BOOK_001");

    let other_phone = unique_phone();
    let other = onboard(&router, &state, &other_phone).await;
    let foreign_edit = send(
        &router,
        json_request(
            Method::PATCH,
            &format!("/api/v1/books/{book_id}"),
            Some(json!({ "title": "Hijacked" })),
            Some(&other),
        ),
    )
    .await;
    assert_eq!(foreign_edit.status, StatusCode::FORBIDDEN);
    assert_eq!(foreign_edit.error_code(), "AUTHZ_001");

    let paused = send(
        &router,
        json_request(
            Method::PATCH,
            &format!("/api/v1/books/{book_id}"),
            Some(json!({ "status": "paused" })),
            Some(&owner),
        ),
    )
    .await;
    assert_eq!(paused.status, StatusCode::OK, "{:?}", paused.body);
    assert_eq!(paused.body["availability"], "paused");

    let removed = send(
        &router,
        json_request(
            Method::DELETE,
            &format!("/api/v1/books/{book_id}"),
            None,
            Some(&owner),
        ),
    )
    .await;
    assert_eq!(removed.status, StatusCode::NO_CONTENT);
    let after_remove = send(&router, get(&format!("/api/v1/books/{book_id}"), None)).await;
    assert_eq!(after_remove.status, StatusCode::OK);
    assert_eq!(after_remove.body["availability"], "removed");
}

#[tokio::test]
async fn request_accept_chat_and_notifications_flow() {
    let (router, state) = setup().await;
    let owner = onboard(&router, &state, &unique_phone()).await;
    let borrower = onboard(&router, &state, &unique_phone()).await;
    let second = onboard(&router, &state, &unique_phone()).await;
    let outsider = onboard(&router, &state, &unique_phone()).await;

    let book = create_book(
        &router,
        &owner,
        &format!("Lendable {}", Uuid::now_v7().simple()),
    )
    .await;
    let book_id = book["id"].as_str().unwrap().to_string();
    add_cover(&router, &owner, &book_id).await;

    let request = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/books/{book_id}/requests"),
            None,
            Some(&borrower),
        ),
    )
    .await;
    assert_eq!(request.status, StatusCode::CREATED, "{:?}", request.body);
    let request_id = request.body["id"].as_str().unwrap().to_string();
    let conversation_id = request.body["conversation_id"]
        .as_str()
        .unwrap()
        .to_string();
    assert_eq!(request.body["status"], "pending");

    let duplicate = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/books/{book_id}/requests"),
            None,
            Some(&borrower),
        ),
    )
    .await;
    assert_eq!(duplicate.status, StatusCode::CONFLICT);
    assert_eq!(duplicate.error_code(), "REQ_004");

    let second_request = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/books/{book_id}/requests"),
            None,
            Some(&second),
        ),
    )
    .await;
    assert_eq!(second_request.status, StatusCode::CREATED);

    let incoming = send(&router, get("/api/v1/me/incoming-requests", Some(&owner))).await;
    assert_eq!(incoming.status, StatusCode::OK);
    let has_request = incoming.body["data"]
        .as_array()
        .unwrap()
        .iter()
        .any(|item| item["id"] == Value::String(request_id.clone()));
    assert!(has_request, "{:?}", incoming.body);

    let forbidden_accept = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/requests/{request_id}/accept"),
            None,
            Some(&borrower),
        ),
    )
    .await;
    assert_eq!(forbidden_accept.status, StatusCode::FORBIDDEN);

    let accepted = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/requests/{request_id}/accept"),
            None,
            Some(&owner),
        ),
    )
    .await;
    assert_eq!(accepted.status, StatusCode::OK, "{:?}", accepted.body);
    assert_eq!(accepted.body["status"], "awaiting_payment");
    assert_eq!(accepted.body["amount_irr"], 200_000);
    let loan_id = accepted.body["loan_id"].as_str().unwrap().to_string();
    assert!(!loan_id.is_empty());
    assert!(accepted.body["payment_deadline_at"].is_string());

    let repeat = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/requests/{request_id}/accept"),
            None,
            Some(&owner),
        ),
    )
    .await;
    assert_eq!(repeat.status, StatusCode::CONFLICT);
    assert_eq!(repeat.error_code(), "REQ_006");

    let second_mine = send(&router, get("/api/v1/me/requests", Some(&second))).await;
    let second_request_id = second_request.body["id"].as_str().unwrap().to_string();
    let expired = second_mine.body["data"]
        .as_array()
        .unwrap()
        .iter()
        .find(|item| item["id"].as_str() == Some(second_request_id.as_str()))
        .cloned();
    assert_eq!(expired.unwrap()["status"], "expired");

    let detail = send(&router, get(&format!("/api/v1/books/{book_id}"), None)).await;
    assert_eq!(detail.body["availability"], "awaiting_payment");

    let conversations = send(&router, get("/api/v1/conversations", Some(&borrower))).await;
    assert_eq!(conversations.status, StatusCode::OK);
    let conversation = conversations.body["data"]
        .as_array()
        .unwrap()
        .iter()
        .find(|item| item["conversation_id"] == Value::String(conversation_id.clone()))
        .cloned()
        .expect("conversation listed for borrower");
    assert_eq!(conversation["book"]["id"], Value::String(book_id.clone()));

    let sent = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/conversations/{conversation_id}/messages"),
            Some(json!({ "body": "سلام، کجایید؟" })),
            Some(&borrower),
        ),
    )
    .await;
    assert_eq!(sent.status, StatusCode::CREATED, "{:?}", sent.body);

    let messages = send(
        &router,
        get(
            &format!("/api/v1/conversations/{conversation_id}/messages"),
            Some(&owner),
        ),
    )
    .await;
    assert_eq!(messages.status, StatusCode::OK);
    assert_eq!(messages.body["data"].as_array().unwrap().len(), 1);
    assert_eq!(messages.body["data"][0]["body"], "سلام، کجایید؟");

    let intruder = send(
        &router,
        get(
            &format!("/api/v1/conversations/{conversation_id}/messages"),
            Some(&outsider),
        ),
    )
    .await;
    assert_eq!(intruder.status, StatusCode::FORBIDDEN);

    let notifications = send(&router, get("/api/v1/notifications", Some(&owner))).await;
    assert_eq!(
        notifications.status,
        StatusCode::OK,
        "{:?}",
        notifications.body
    );
    assert!(!notifications.body["data"].as_array().unwrap().is_empty());
    let unread = send(
        &router,
        get("/api/v1/notifications/unread-count", Some(&owner)),
    )
    .await;
    assert!(unread.body["count"].as_i64().unwrap() >= 1);
    let read_all = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/notifications/read-all",
            None,
            Some(&owner),
        ),
    )
    .await;
    assert_eq!(read_all.status, StatusCode::OK);
    let unread_after = send(
        &router,
        get("/api/v1/notifications/unread-count", Some(&owner)),
    )
    .await;
    assert_eq!(unread_after.body["count"], 0);

    let cancelled = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/requests/{request_id}/cancel"),
            None,
            Some(&borrower),
        ),
    )
    .await;
    assert_eq!(cancelled.status, StatusCode::OK, "{:?}", cancelled.body);
    assert_eq!(cancelled.body["status"], "cancelled");

    let available_again = send(&router, get(&format!("/api/v1/books/{book_id}"), None)).await;
    assert_eq!(available_again.body["availability"], "available");

    let closed = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/conversations/{conversation_id}/messages"),
            Some(json!({ "body": "بعد از لغو" })),
            Some(&borrower),
        ),
    )
    .await;
    assert_eq!(closed.status, StatusCode::CONFLICT);
}

#[tokio::test]
async fn incomplete_profile_cannot_lend() {
    let (router, state) = setup().await;
    let owner = onboard(&router, &state, &unique_phone()).await;
    let book = create_book(
        &router,
        &owner,
        &format!("Gated {}", Uuid::now_v7().simple()),
    )
    .await;
    let book_id = book["id"].as_str().unwrap().to_string();

    let fresh_phone = unique_phone();
    let fresh = login(&router, &state, &fresh_phone).await;
    let category_id = first_category_id(&router).await;
    let book_attempt = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/books",
            Some(json!({
                "title": "Blocked",
                "author": "Nobody",
                "category_id": category_id,
                "condition": "good",
                "city_id": 1,
                "duration_days": 30
            })),
            Some(&fresh),
        ),
    )
    .await;
    assert_eq!(book_attempt.status, StatusCode::FORBIDDEN);
    assert_eq!(book_attempt.error_code(), "PROFILE_001");

    let request_attempt = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/books/{book_id}/requests"),
            None,
            Some(&fresh),
        ),
    )
    .await;
    assert_eq!(request_attempt.status, StatusCode::FORBIDDEN);
    assert_eq!(request_attempt.error_code(), "PROFILE_001");
}
