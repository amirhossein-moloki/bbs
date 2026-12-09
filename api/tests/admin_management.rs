use std::sync::atomic::{AtomicU32, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

use axum::body::Body;
use axum::http::{header, HeaderMap, Method, Request, StatusCode};
use axum::Router;
use bss_api::config::{AppEnv, Config};
use bss_api::db;
use bss_api::entities::{admin_audit_log, admin_users, users};
use bss_api::errors::AppError;
use bss_api::providers::sms::MockSms;
use bss_api::providers::storage::{MockStorage, StorageProvider};
use bss_api::repositories::admins;
use bss_api::routes;
use bss_api::services::admin_users::{self as admin_service, CreateAdminInput, UpdateAdminInput};
use bss_api::services::auth::ClientMeta;
use bss_api::state::AppState;
use bss_api::utils::phone as phone_util;
use http_body_util::BodyExt;
use migration::{Migrator, MigratorTrait};
use sea_orm::{
    ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QueryOrder, Statement, TransactionTrait,
};
use serde_json::{json, Value};
use tower::ServiceExt;
use uuid::Uuid;

static MIGRATED: tokio::sync::OnceCell<()> = tokio::sync::OnceCell::const_new();
static PHONE_SEQ: AtomicU32 = AtomicU32::new(0);

fn test_config() -> Config {
    if dotenvy::from_filename("../.env.dev").is_err() {
        let _ = dotenvy::from_filename("../.env");
    }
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
    config.otp_resend_cooldown_seconds = 0;
    config.otp_hourly_limit = 1_000;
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
    format!("0935{:07}", (seed.wrapping_add(seq) % 10_000_000))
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

    fn set_cookie_lines(&self) -> Vec<String> {
        self.headers
            .get_all(header::SET_COOKIE)
            .iter()
            .filter_map(|value| value.to_str().ok())
            .map(str::to_string)
            .collect()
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

async fn request_otp(router: &Router, path: &str, phone: &str) -> String {
    let reply = send(
        router,
        json_request(Method::POST, path, Some(json!({ "phone": phone })), None),
    )
    .await;
    assert_eq!(reply.status, StatusCode::OK, "{:?}", reply.body);
    reply.body["challenge_id"].as_str().unwrap().to_string()
}

async fn login_member(router: &Router, state: &AppState, phone: &str) -> (String, Uuid) {
    let challenge = request_otp(router, "/api/v1/auth/otp/request", phone).await;
    let code = state.sms.last_code_for_test(phone).expect("otp");
    let reply = send(
        router,
        json_request(
            Method::POST,
            "/api/v1/auth/otp/verify",
            Some(json!({ "challenge_id": challenge, "code": code })),
            None,
        ),
    )
    .await;
    assert_eq!(reply.status, StatusCode::OK, "{:?}", reply.body);
    let user_id = Uuid::parse_str(reply.body["user"]["id"].as_str().unwrap()).unwrap();
    (reply.cookie_header().unwrap(), user_id)
}

async fn create_onboarded_member(
    router: &Router,
    state: &AppState,
    phone: &str,
    name: &str,
) -> (String, Uuid) {
    let (cookies, user_id) = login_member(router, state, phone).await;
    let patch = send(
        router,
        json_request(
            Method::PATCH,
            "/api/v1/me",
            Some(json!({ "display_name": name, "city_id": 1 })),
            Some(&cookies),
        ),
    )
    .await;
    assert_eq!(patch.status, StatusCode::OK, "{:?}", patch.body);
    (cookies, user_id)
}

async fn login_admin_with_reply(router: &Router, state: &AppState, phone: &str) -> Reply {
    let challenge = request_otp(router, "/api/v1/admin/auth/otp/request", phone).await;
    let code = state.sms.last_code_for_test(phone).expect("admin otp");
    send(
        router,
        json_request(
            Method::POST,
            "/api/v1/admin/auth/otp/verify",
            Some(json!({ "challenge_id": challenge, "code": code })),
            None,
        ),
    )
    .await
}

async fn seed_and_login_admin(
    router: &Router,
    state: &AppState,
    name: &str,
    role: &str,
) -> (admin_users::Model, String) {
    let phone = unique_phone();
    let model = admins::insert(&state.db, phone.clone(), name.to_string(), role.to_string())
        .await
        .expect("insert admin");
    let reply = login_admin_with_reply(router, state, &phone).await;
    assert_eq!(reply.status, StatusCode::OK, "{:?}", reply.body);
    let cookies = reply.cookie_header().expect("admin cookies");
    (model, cookies)
}

#[tokio::test]
async fn authz_matrix_and_audited_denials() {
    let (router, state) = setup().await;
    let (full_admin, _) = seed_and_login_admin(&router, &state, "Full Admin", "admin").await;
    let (support, support_cookies) =
        seed_and_login_admin(&router, &state, "Support Agent", "support").await;
    let (reviewer, reviewer_cookies) =
        seed_and_login_admin(&router, &state, "Dispute Reviewer", "dispute_reviewer").await;

    let member_phone = unique_phone();
    let (member_cookies, member_id) =
        create_onboarded_member(&router, &state, &member_phone, "عضو نمونه").await;

    // Unauthenticated -> 401
    let unauth_admins = send(&router, get("/api/v1/admin/admins", None)).await;
    assert_eq!(unauth_admins.status, StatusCode::UNAUTHORIZED);
    assert_eq!(unauth_admins.error_code(), "AUTH_007");

    let unauth_users = send(&router, get("/api/v1/admin/users", None)).await;
    assert_eq!(unauth_users.status, StatusCode::UNAUTHORIZED);
    assert_eq!(unauth_users.error_code(), "AUTH_007");

    // Normal user cookie cannot access admin endpoints -> 401
    let user_admins = send(&router, get("/api/v1/admin/admins", Some(&member_cookies))).await;
    assert_eq!(user_admins.status, StatusCode::UNAUTHORIZED);
    assert_eq!(user_admins.error_code(), "AUTH_007");

    // Support & dispute_reviewer denied admin management and user suspension -> 403 + audit row
    for (actor_id, cookies) in [
        (support.id, &support_cookies),
        (reviewer.id, &reviewer_cookies),
    ] {
        let r1 = send(&router, get("/api/v1/admin/admins", Some(cookies))).await;
        assert_eq!(r1.status, StatusCode::FORBIDDEN);
        assert_eq!(r1.error_code(), "AUTHZ_001");

        let r2 = send(
            &router,
            json_request(
                Method::POST,
                "/api/v1/admin/admins",
                Some(json!({ "phone": unique_phone(), "name": "Nope", "role": "support" })),
                Some(cookies),
            ),
        )
        .await;
        assert_eq!(r2.status, StatusCode::FORBIDDEN);
        assert_eq!(r2.error_code(), "AUTHZ_001");

        let r3 = send(
            &router,
            json_request(
                Method::PATCH,
                &format!("/api/v1/admin/admins/{}", full_admin.id),
                Some(json!({ "name": "Hacked" })),
                Some(cookies),
            ),
        )
        .await;
        assert_eq!(r3.status, StatusCode::FORBIDDEN);
        assert_eq!(r3.error_code(), "AUTHZ_001");

        let r4 = send(
            &router,
            json_request(
                Method::POST,
                &format!("/api/v1/admin/users/{member_id}/suspend"),
                Some(json!({ "reason": "دلیل غیرمجاز" })),
                Some(cookies),
            ),
        )
        .await;
        assert_eq!(r4.status, StatusCode::FORBIDDEN);
        assert_eq!(r4.error_code(), "AUTHZ_001");

        let denied_logs = admin_audit_log::Entity::find()
            .filter(admin_audit_log::Column::ActorId.eq(actor_id))
            .filter(admin_audit_log::Column::Action.eq("admin_denied"))
            .all(&state.db)
            .await
            .unwrap();
        assert!(denied_logs.len() >= 4);
    }

    // Support can read users list and user detail, with masked phone only
    let list = send(
        &router,
        get(
            &format!("/api/v1/admin/users?q={member_phone}"),
            Some(&support_cookies),
        ),
    )
    .await;
    assert_eq!(list.status, StatusCode::OK, "{:?}", list.body);
    assert_eq!(list.body["data"].as_array().unwrap().len(), 1);
    assert_eq!(
        list.body["data"][0]["phone_masked"],
        phone_util::mask(&member_phone)
    );

    let detail = send(
        &router,
        get(
            &format!("/api/v1/admin/users/{member_id}"),
            Some(&support_cookies),
        ),
    )
    .await;
    assert_eq!(detail.status, StatusCode::OK, "{:?}", detail.body);
    assert_eq!(detail.body["phone"], phone_util::mask(&member_phone));
    assert_eq!(detail.body["phone_masked"], phone_util::mask(&member_phone));
}

#[tokio::test]
async fn csrf_and_unknown_fields_are_rejected() {
    let (router, state) = setup().await;
    let (_, admin_cookies) = seed_and_login_admin(&router, &state, "CSRF Admin", "admin").await;

    let missing_csrf = Request::builder()
        .method(Method::POST)
        .uri("/api/v1/admin/admins")
        .header("origin", "http://localhost:3000")
        .header(header::CONTENT_TYPE, "application/json")
        .header(header::COOKIE, admin_cookies.as_str())
        .body(Body::from(
            json!({ "phone": unique_phone(), "name": "Test", "role": "support" }).to_string(),
        ))
        .unwrap();
    let csrf_reply = send(&router, missing_csrf).await;
    assert_eq!(csrf_reply.status, StatusCode::FORBIDDEN);
    assert_eq!(csrf_reply.error_code(), "AUTH_009");

    let unknown_field = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/admin/admins",
            Some(json!({
                "phone": unique_phone(),
                "name": "Test",
                "role": "support",
                "unexpected": true
            })),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(unknown_field.status, StatusCode::BAD_REQUEST);
    assert_eq!(unknown_field.error_code(), "VALIDATION_001");
}

#[tokio::test]
async fn promote_member_login_cookie_path_and_audit_privacy() {
    let (router, state) = setup().await;
    let (_, admin_cookies) = seed_and_login_admin(&router, &state, "Root Admin", "admin").await;

    let member_phone = unique_phone();
    let (_, member_id) =
        create_onboarded_member(&router, &state, &member_phone, "سارا محمدی").await;

    // Before promotion, admin_account is null
    let before_list = send(
        &router,
        get(
            &format!("/api/v1/admin/users?q={member_phone}"),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(before_list.status, StatusCode::OK);
    assert_eq!(before_list.body["data"][0]["admin_account"], Value::Null);

    // Promote existing member
    let created = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/admin/admins",
            Some(json!({
                "user_id": member_id,
                "role": "support",
                "reason": "اضافه‌شدن به تیم پشتیبانی"
            })),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(created.status, StatusCode::CREATED, "{:?}", created.body);
    assert_eq!(created.body["name"], "سارا محمدی");
    assert_eq!(created.body["role"], "support");
    assert_eq!(
        created.body["phone_masked"],
        phone_util::mask(&member_phone)
    );
    assert_eq!(created.body["is_active"], Value::Bool(true));
    assert_eq!(created.body["is_self"], Value::Bool(false));
    let promoted_id = created.body["id"].as_str().unwrap().to_string();

    // Audit row has masked phone and never raw phone
    let audit_row = admin_audit_log::Entity::find()
        .filter(admin_audit_log::Column::Action.eq("admin_create"))
        .filter(admin_audit_log::Column::TargetId.eq(&promoted_id))
        .order_by_desc(admin_audit_log::Column::Id)
        .one(&state.db)
        .await
        .unwrap()
        .expect("admin_create audit row");
    let after_str = audit_row.after_json.unwrap().to_string();
    assert!(
        !after_str.contains(&member_phone),
        "raw phone leaked in audit log"
    );
    assert!(after_str.contains(&phone_util::mask(&member_phone)));

    // Full admin sees admin_account and full phone on user detail
    let detail = send(
        &router,
        get(
            &format!("/api/v1/admin/users/{member_id}"),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(detail.status, StatusCode::OK);
    assert_eq!(detail.body["phone"], member_phone);
    assert_eq!(detail.body["admin_account"]["role"], "support");

    // Promoted member logs into admin panel; bss_aa cookie has Path=/
    let login_reply = login_admin_with_reply(&router, &state, &member_phone).await;
    assert_eq!(login_reply.status, StatusCode::OK, "{:?}", login_reply.body);
    let set_cookies = login_reply.set_cookie_lines();
    let access_cookie = set_cookies
        .iter()
        .find(|line| line.starts_with("bss_aa="))
        .expect("bss_aa cookie set");
    assert!(
        access_cookie.contains("Path=/;") || access_cookie.ends_with("Path=/"),
        "expected bss_aa Path=/, got {access_cookie}"
    );
    assert!(!access_cookie.contains("Path=/api/v1/admin"));

    let promoted_cookies = login_reply.cookie_header().unwrap();
    let me = send(&router, get("/api/v1/admin/me", Some(&promoted_cookies))).await;
    assert_eq!(me.status, StatusCode::OK);
    assert_eq!(me.body["role"], "support");
}

#[tokio::test]
async fn conflict_guards_for_duplicate_and_suspended_users() {
    let (router, state) = setup().await;
    let (_, admin_cookies) = seed_and_login_admin(&router, &state, "Root Admin", "admin").await;

    let phone = unique_phone();
    let first = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/admin/admins",
            Some(json!({ "phone": phone, "name": "First Admin", "role": "support" })),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(first.status, StatusCode::CREATED);

    let duplicate = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/admin/admins",
            Some(json!({ "phone": phone, "name": "Dup Admin", "role": "admin" })),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(duplicate.status, StatusCode::CONFLICT);
    assert_eq!(duplicate.error_code(), "CONFLICT_001");

    // Suspended member cannot be promoted
    let member_phone = unique_phone();
    let (_, member_id) =
        create_onboarded_member(&router, &state, &member_phone, "کاربر مسدود").await;
    let suspend = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/admin/users/{member_id}/suspend"),
            Some(json!({ "reason": "تخلف تستی برای مسدودی" })),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(suspend.status, StatusCode::OK);

    let promote_suspended = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/admin/admins",
            Some(json!({ "user_id": member_id, "name": "Blocked", "role": "support" })),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(promote_suspended.status, StatusCode::CONFLICT);
    assert_eq!(promote_suspended.error_code(), "CONFLICT_001");
}

#[tokio::test]
async fn suspend_and_unsuspend_respects_profile_constraint_and_revokes_sessions() {
    let (router, state) = setup().await;
    let (_, admin_cookies) = seed_and_login_admin(&router, &state, "Root Admin", "admin").await;

    // 1) Onboarded active member
    let active_phone = unique_phone();
    let (member_cookies, active_id) =
        create_onboarded_member(&router, &state, &active_phone, "عضو فعال").await;

    let me_before = send(&router, get("/api/v1/me", Some(&member_cookies))).await;
    assert_eq!(me_before.status, StatusCode::OK);

    let suspended = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/admin/users/{active_id}/suspend"),
            Some(json!({ "reason": "مسدودسازی موقت برای بررسی" })),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(suspended.status, StatusCode::OK);
    assert_eq!(suspended.body["status"], "suspended");

    // Token version incremented and sessions revoked -> /me rejected
    let me_after = send(&router, get("/api/v1/me", Some(&member_cookies))).await;
    assert_eq!(me_after.status, StatusCode::UNAUTHORIZED);
    assert_eq!(me_after.error_code(), "AUTH_007");

    let user_row = users::Entity::find_by_id(active_id)
        .one(&state.db)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(user_row.token_version, 2);

    let unsuspended = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/admin/users/{active_id}/unsuspend"),
            Some(json!({ "reason": "رفع مسدودی پس از بررسی" })),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(unsuspended.status, StatusCode::OK);
    assert_eq!(unsuspended.body["status"], "active");

    let detail = send(
        &router,
        get(
            &format!("/api/v1/admin/users/{active_id}"),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(detail.body["suspended_reason"], Value::Null);

    // 2) Un-onboarded (pending_profile) user must restore to pending_profile, not active
    let pending_phone = unique_phone();
    let (_, pending_id) = login_member(&router, &state, &pending_phone).await;
    let suspend_pending = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/admin/users/{pending_id}/suspend"),
            Some(json!({ "reason": "مسدودی کاربر پروفایل ناقص" })),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(suspend_pending.status, StatusCode::OK);
    assert_eq!(suspend_pending.body["status"], "suspended");

    let unsuspend_pending = send(
        &router,
        json_request(
            Method::POST,
            &format!("/api/v1/admin/users/{pending_id}/unsuspend"),
            Some(json!({ "reason": "رفع مسدودی پروفایل ناقص" })),
            Some(&admin_cookies),
        ),
    )
    .await;
    assert_eq!(
        unsuspend_pending.status,
        StatusCode::OK,
        "{:?}",
        unsuspend_pending.body
    );
    assert_eq!(unsuspend_pending.body["status"], "pending_profile");
}

#[tokio::test]
async fn role_update_and_deactivation_revoke_admin_sessions() {
    let (router, state) = setup().await;
    let (_, root_cookies) = seed_and_login_admin(&router, &state, "Root Admin", "admin").await;

    let staff_phone = unique_phone();
    let created = send(
        &router,
        json_request(
            Method::POST,
            "/api/v1/admin/admins",
            Some(json!({ "phone": staff_phone, "name": "کارمند", "role": "support" })),
            Some(&root_cookies),
        ),
    )
    .await;
    assert_eq!(created.status, StatusCode::CREATED);
    let staff_id = created.body["id"].as_str().unwrap().to_string();

    let staff_login = login_admin_with_reply(&router, &state, &staff_phone).await;
    assert_eq!(staff_login.status, StatusCode::OK);
    let staff_cookies = staff_login.cookie_header().unwrap();
    assert_eq!(
        send(&router, get("/api/v1/admin/me", Some(&staff_cookies)))
            .await
            .status,
        StatusCode::OK
    );

    // Role change revokes active session immediately
    let updated = send(
        &router,
        json_request(
            Method::PATCH,
            &format!("/api/v1/admin/admins/{staff_id}"),
            Some(json!({ "role": "dispute_reviewer", "reason": "تغییر واحد" })),
            Some(&root_cookies),
        ),
    )
    .await;
    assert_eq!(updated.status, StatusCode::OK);
    assert_eq!(updated.body["role"], "dispute_reviewer");

    let old_me = send(&router, get("/api/v1/admin/me", Some(&staff_cookies))).await;
    assert_eq!(old_me.status, StatusCode::UNAUTHORIZED);
    assert_eq!(old_me.error_code(), "AUTH_007");

    let audit_update = admin_audit_log::Entity::find()
        .filter(admin_audit_log::Column::Action.eq("admin_update"))
        .filter(admin_audit_log::Column::TargetId.eq(&staff_id))
        .order_by_desc(admin_audit_log::Column::Id)
        .one(&state.db)
        .await
        .unwrap()
        .expect("admin_update audit row");
    assert_eq!(audit_update.before_json.unwrap()["role"], "support");
    let after_str = audit_update.after_json.unwrap().to_string();
    assert!(!after_str.contains(&staff_phone));

    // Re-login then deactivate -> session revoked + login denied
    let staff_login2 = login_admin_with_reply(&router, &state, &staff_phone).await;
    assert_eq!(staff_login2.status, StatusCode::OK);
    let staff_cookies2 = staff_login2.cookie_header().unwrap();

    let deactivated = send(
        &router,
        json_request(
            Method::PATCH,
            &format!("/api/v1/admin/admins/{staff_id}"),
            Some(json!({ "is_active": false, "reason": "تعلیق همکاری" })),
            Some(&root_cookies),
        ),
    )
    .await;
    assert_eq!(deactivated.status, StatusCode::OK);
    assert_eq!(deactivated.body["is_active"], Value::Bool(false));

    assert_eq!(
        send(&router, get("/api/v1/admin/me", Some(&staff_cookies2)))
            .await
            .status,
        StatusCode::UNAUTHORIZED
    );
    let denied_login = login_admin_with_reply(&router, &state, &staff_phone).await;
    assert_eq!(denied_login.status, StatusCode::FORBIDDEN);
    assert_eq!(denied_login.error_code(), "AUTH_008");

    // Re-activate -> login works again
    let reactivated = send(
        &router,
        json_request(
            Method::PATCH,
            &format!("/api/v1/admin/admins/{staff_id}"),
            Some(json!({ "is_active": true })),
            Some(&root_cookies),
        ),
    )
    .await;
    assert_eq!(reactivated.status, StatusCode::OK);
    assert_eq!(
        login_admin_with_reply(&router, &state, &staff_phone)
            .await
            .status,
        StatusCode::OK
    );
}

#[tokio::test]
async fn self_lockout_and_last_active_admin_guards() {
    let (router, state) = setup().await;
    let (root, root_cookies) = seed_and_login_admin(&router, &state, "Self Admin", "admin").await;

    // Self demotion and self deactivation -> 409 CONFLICT_001
    let self_demote = send(
        &router,
        json_request(
            Method::PATCH,
            &format!("/api/v1/admin/admins/{}", root.id),
            Some(json!({ "role": "support" })),
            Some(&root_cookies),
        ),
    )
    .await;
    assert_eq!(self_demote.status, StatusCode::CONFLICT);
    assert_eq!(self_demote.error_code(), "CONFLICT_001");

    let self_disable = send(
        &router,
        json_request(
            Method::PATCH,
            &format!("/api/v1/admin/admins/{}", root.id),
            Some(json!({ "is_active": false })),
            Some(&root_cookies),
        ),
    )
    .await;
    assert_eq!(self_disable.status, StatusCode::CONFLICT);
    assert_eq!(self_disable.error_code(), "CONFLICT_001");

    // Self rename succeeds
    let self_rename = send(
        &router,
        json_request(
            Method::PATCH,
            &format!("/api/v1/admin/admins/{}", root.id),
            Some(json!({ "name": "مدیر به‌روزشده" })),
            Some(&root_cookies),
        ),
    )
    .await;
    assert_eq!(self_rename.status, StatusCode::OK);
    assert_eq!(self_rename.body["name"], "مدیر به‌روزشده");
    assert_eq!(self_rename.body["is_self"], Value::Bool(true));

    // Last-active-admin guard tested inside an isolated rolled-back transaction
    let txn = state.db.begin().await.expect("begin txn");
    txn.execute(Statement::from_string(
        txn.get_database_backend(),
        "UPDATE admin_users SET is_active = FALSE WHERE role = 'admin'",
    ))
    .await
    .expect("deactivate existing admins in txn");

    let sole_phone = unique_phone();
    let meta = ClientMeta::default();
    let sole = admin_service::create_admin_in_txn(
        &txn,
        None,
        CreateAdminInput {
            user_id: None,
            phone: Some(sole_phone),
            name: Some("Sole Admin".to_string()),
            role: "admin".to_string(),
            reason: None,
            upsert: false,
        },
        &meta,
    )
    .await
    .expect("insert sole active admin")
    .admin;

    let demote_sole = admin_service::update_admin_in_txn(
        &txn,
        None,
        sole.id,
        UpdateAdminInput {
            name: None,
            role: Some("support".to_string()),
            is_active: None,
            reason: None,
        },
        &meta,
    )
    .await;
    assert!(matches!(demote_sole, Err(AppError::Conflict)));

    let disable_sole = admin_service::update_admin_in_txn(
        &txn,
        None,
        sole.id,
        UpdateAdminInput {
            name: None,
            role: None,
            is_active: Some(false),
            reason: None,
        },
        &meta,
    )
    .await;
    assert!(matches!(disable_sole, Err(AppError::Conflict)));

    // Adding a second active full admin allows demoting the first
    let second_phone = unique_phone();
    admin_service::create_admin_in_txn(
        &txn,
        None,
        CreateAdminInput {
            user_id: None,
            phone: Some(second_phone),
            name: Some("Second Admin".to_string()),
            role: "admin".to_string(),
            reason: None,
            upsert: false,
        },
        &meta,
    )
    .await
    .expect("insert second active admin");

    let demote_first = admin_service::update_admin_in_txn(
        &txn,
        None,
        sole.id,
        UpdateAdminInput {
            name: None,
            role: Some("support".to_string()),
            is_active: None,
            reason: None,
        },
        &meta,
    )
    .await
    .expect("demoting first with two active admins succeeds");
    assert_eq!(demote_first.role, "support");

    txn.rollback().await.expect("rollback isolated txn");
}

#[tokio::test]
async fn cli_upsert_updates_existing_admin_and_revokes_sessions() {
    let (router, state) = setup().await;
    let phone = unique_phone();
    let meta = ClientMeta {
        user_agent: Some("bss-admin-cli".to_string()),
        ip_hash: None,
    };

    let first = admin_service::create_admin(
        &state.db,
        None,
        CreateAdminInput {
            user_id: None,
            phone: Some(phone.clone()),
            name: Some("CLI Initial".to_string()),
            role: "support".to_string(),
            reason: None,
            upsert: true,
        },
        &meta,
    )
    .await
    .expect("first upsert creates");
    assert!(first.created);

    let login = login_admin_with_reply(&router, &state, &phone).await;
    assert_eq!(login.status, StatusCode::OK);
    let old_cookies = login.cookie_header().unwrap();

    let second = admin_service::create_admin(
        &state.db,
        None,
        CreateAdminInput {
            user_id: None,
            phone: Some(phone),
            name: Some("CLI Updated".to_string()),
            role: "dispute_reviewer".to_string(),
            reason: Some("به‌روزرسانی CLI".to_string()),
            upsert: true,
        },
        &meta,
    )
    .await
    .expect("second upsert updates");
    assert!(!second.created);
    assert_eq!(second.admin.name, "CLI Updated");
    assert_eq!(second.admin.role, "dispute_reviewer");

    let me = send(&router, get("/api/v1/admin/me", Some(&old_cookies))).await;
    assert_eq!(me.status, StatusCode::UNAUTHORIZED);
}
