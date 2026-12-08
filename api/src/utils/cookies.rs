use axum_extra::extract::cookie::{Cookie, CookieJar, SameSite};
use cookie::time::Duration;

use crate::config::{Config, CookieSameSite};

pub const USER_ACCESS_COOKIE: &str = "bss_at";
pub const USER_REFRESH_COOKIE: &str = "bss_rt";
pub const ADMIN_ACCESS_COOKIE: &str = "bss_aa";
pub const ADMIN_REFRESH_COOKIE: &str = "bss_ar";

const USER_ACCESS_PATH: &str = "/";
const USER_REFRESH_PATH: &str = "/api/v1/auth";
const ADMIN_ACCESS_PATH: &str = "/api/v1/admin";
const ADMIN_REFRESH_PATH: &str = "/api/v1/admin/auth";

fn same_site(value: CookieSameSite) -> SameSite {
    match value {
        CookieSameSite::Lax => SameSite::Lax,
        CookieSameSite::Strict => SameSite::Strict,
        CookieSameSite::None => SameSite::None,
    }
}

fn cookie(
    config: &Config,
    name: &'static str,
    value: String,
    path: &'static str,
    ttl_seconds: i64,
) -> Cookie<'static> {
    let mut builder = Cookie::build((name, value))
        .path(path)
        .http_only(true)
        .secure(config.cookie_secure)
        .same_site(same_site(config.cookie_same_site))
        .max_age(Duration::seconds(ttl_seconds));
    if let Some(domain) = config.cookie_domain.clone() {
        builder = builder.domain(domain);
    }
    builder.build()
}

pub fn set_user_tokens(jar: CookieJar, config: &Config, access: &str, refresh: &str) -> CookieJar {
    let access = cookie(
        config,
        USER_ACCESS_COOKIE,
        access.to_string(),
        USER_ACCESS_PATH,
        config.access_token_ttl_minutes * 60,
    );
    let refresh = cookie(
        config,
        USER_REFRESH_COOKIE,
        refresh.to_string(),
        USER_REFRESH_PATH,
        config.refresh_token_ttl_days * 86_400,
    );
    jar.add(access).add(refresh)
}

pub fn clear_user_tokens(jar: CookieJar, config: &Config) -> CookieJar {
    let access = cookie(
        config,
        USER_ACCESS_COOKIE,
        String::new(),
        USER_ACCESS_PATH,
        0,
    );
    let refresh = cookie(
        config,
        USER_REFRESH_COOKIE,
        String::new(),
        USER_REFRESH_PATH,
        0,
    );
    jar.add(access).add(refresh)
}

pub fn set_admin_tokens(jar: CookieJar, config: &Config, access: &str, refresh: &str) -> CookieJar {
    let access = cookie(
        config,
        ADMIN_ACCESS_COOKIE,
        access.to_string(),
        ADMIN_ACCESS_PATH,
        config.access_token_ttl_minutes * 60,
    );
    let refresh = cookie(
        config,
        ADMIN_REFRESH_COOKIE,
        refresh.to_string(),
        ADMIN_REFRESH_PATH,
        config.refresh_token_ttl_days * 86_400,
    );
    jar.add(access).add(refresh)
}

pub fn clear_admin_tokens(jar: CookieJar, config: &Config) -> CookieJar {
    let access = cookie(
        config,
        ADMIN_ACCESS_COOKIE,
        String::new(),
        ADMIN_ACCESS_PATH,
        0,
    );
    let refresh = cookie(
        config,
        ADMIN_REFRESH_COOKIE,
        String::new(),
        ADMIN_REFRESH_PATH,
        0,
    );
    jar.add(access).add(refresh)
}

pub fn user_access_token(jar: &CookieJar) -> Option<String> {
    jar.get(USER_ACCESS_COOKIE).map(|c| c.value().to_string())
}

pub fn user_refresh_token(jar: &CookieJar) -> Option<String> {
    jar.get(USER_REFRESH_COOKIE).map(|c| c.value().to_string())
}

pub fn admin_access_token(jar: &CookieJar) -> Option<String> {
    jar.get(ADMIN_ACCESS_COOKIE).map(|c| c.value().to_string())
}

pub fn admin_refresh_token(jar: &CookieJar) -> Option<String> {
    jar.get(ADMIN_REFRESH_COOKIE).map(|c| c.value().to_string())
}
