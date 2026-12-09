use std::env;
use std::fmt;
use std::path::PathBuf;

use url::Url;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AppEnv {
    Local,
    Test,
    Staging,
    Production,
}

impl AppEnv {
    pub fn parse(value: &str) -> Result<Self, ConfigError> {
        match value.trim().to_ascii_lowercase().as_str() {
            "local" => Ok(Self::Local),
            "test" => Ok(Self::Test),
            "staging" => Ok(Self::Staging),
            "production" | "prod" => Ok(Self::Production),
            other => Err(ConfigError::new(format!("invalid APP_ENV '{other}'"))),
        }
    }

    pub fn is_production(self) -> bool {
        matches!(self, Self::Production)
    }

    pub fn test_endpoints_enabled(self) -> bool {
        matches!(self, Self::Local | Self::Test)
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Local => "local",
            Self::Test => "test",
            Self::Staging => "staging",
            Self::Production => "production",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PaymentProviderKind {
    Mock,
    Zibal,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SmsProviderKind {
    Mock,
    Melipayamak,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum StorageProviderKind {
    Mock,
    S3,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CookieSameSite {
    Lax,
    Strict,
    None,
}

#[derive(Debug, Clone)]
pub struct Config {
    pub app_env: AppEnv,
    pub app_name: String,
    pub app_url: Url,
    pub api_url: Url,
    pub api_internal_url: Url,
    pub bind_addr: String,
    pub log_level: String,
    pub trust_proxy: bool,
    pub test_secret: Option<String>,

    pub database_url: String,
    pub database_max_connections: u32,
    pub auto_migrate: bool,

    pub jwt_secret: String,
    pub access_token_ttl_minutes: i64,
    pub refresh_token_ttl_days: i64,
    pub otp_pepper: String,
    pub code_pepper: String,

    pub otp_ttl_seconds: i64,
    pub otp_max_attempts: i16,
    pub otp_resend_cooldown_seconds: i64,
    pub otp_hourly_limit: i64,
    pub skip_otp: bool,
    pub code_ttl_seconds: i64,
    pub code_max_attempts: i16,
    pub code_resend_cooldown_seconds: i64,
    pub code_hourly_limit: i64,

    pub cookie_domain: Option<String>,
    pub cookie_secure: bool,
    pub cookie_same_site: CookieSameSite,

    pub payment_provider: PaymentProviderKind,
    pub zibal_merchant: String,
    pub zibal_base_url: String,
    pub zibal_callback_url: String,
    pub zibal_sandbox: bool,

    pub sms_provider: SmsProviderKind,
    pub melipayamak_username: Option<String>,
    pub melipayamak_password: Option<String>,
    pub melipayamak_from: Option<String>,
    pub melipayamak_otp_body_id: Option<String>,
    pub melipayamak_handover_body_id: Option<String>,
    pub melipayamak_return_body_id: Option<String>,
    pub melipayamak_due_body_id: Option<String>,
    pub melipayamak_overdue_body_id: Option<String>,

    pub storage_provider: StorageProviderKind,
    pub storage_local_dir: PathBuf,
    pub s3_endpoint: String,
    pub s3_region: String,
    pub s3_access_key: String,
    pub s3_secret_key: String,
    pub s3_bucket_public: String,
    pub s3_bucket_private: String,
    pub s3_public_base_url: String,
    pub s3_signed_url_ttl_seconds: u64,

    pub max_image_bytes: usize,
    pub max_book_images: usize,
    pub max_dispute_evidence: usize,

    pub jobs_enabled: bool,
    pub job_tick_seconds: u64,

    pub rate_global_per_minute: u32,
    pub rate_auth_per_minute: u32,
    pub rate_upload_per_minute: u32,
}

impl Config {
    pub fn from_env() -> Result<Self, ConfigError> {
        let app_env = AppEnv::parse(&env_or("APP_ENV", "local"))?;
        let app_url = parse_url("APP_URL", "http://localhost:3000")?;
        let api_url = parse_url("API_URL", "http://localhost:8080")?;
        let api_internal_url = parse_url("API_INTERNAL_URL", "http://localhost:8080")?;

        let jwt_secret = required("JWT_SECRET")?;
        if jwt_secret.len() < 32 {
            return Err(ConfigError::new("JWT_SECRET must be at least 32 bytes"));
        }
        let otp_pepper = required("OTP_PEPPER")?;
        let code_pepper = required("CODE_PEPPER")?;
        if otp_pepper.len() < 16 || code_pepper.len() < 16 {
            return Err(ConfigError::new(
                "OTP_PEPPER and CODE_PEPPER must be at least 16 bytes",
            ));
        }

        let database_url = required("DATABASE_URL")?;
        let cookie_secure = parse_bool("COOKIE_SECURE", app_env.is_production())?;
        let cookie_domain = env::var("COOKIE_DOMAIN")
            .ok()
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty() && v != "localhost");
        let cookie_same_site = match env_or("COOKIE_SAMESITE", "lax")
            .to_ascii_lowercase()
            .as_str()
        {
            "lax" => CookieSameSite::Lax,
            "strict" => CookieSameSite::Strict,
            "none" => CookieSameSite::None,
            other => {
                return Err(ConfigError::new(format!(
                    "invalid COOKIE_SAMESITE '{other}'"
                )))
            }
        };

        let payment_provider = match env_or("PAYMENT_PROVIDER", "mock")
            .to_ascii_lowercase()
            .as_str()
        {
            "mock" => PaymentProviderKind::Mock,
            "zibal" => PaymentProviderKind::Zibal,
            other => {
                return Err(ConfigError::new(format!(
                    "invalid PAYMENT_PROVIDER '{other}'"
                )))
            }
        };
        let sms_provider = match env_or("SMS_PROVIDER", "mock").to_ascii_lowercase().as_str() {
            "mock" => SmsProviderKind::Mock,
            "melipayamak" => SmsProviderKind::Melipayamak,
            other => return Err(ConfigError::new(format!("invalid SMS_PROVIDER '{other}'"))),
        };
        let storage_provider = match env_or("STORAGE_PROVIDER", "mock")
            .to_ascii_lowercase()
            .as_str()
        {
            "mock" => StorageProviderKind::Mock,
            "s3" | "minio" => StorageProviderKind::S3,
            other => {
                return Err(ConfigError::new(format!(
                    "invalid STORAGE_PROVIDER '{other}'"
                )))
            }
        };

        let config = Self {
            app_env,
            app_name: env_or("APP_NAME", "BSS"),
            app_url,
            api_url,
            api_internal_url,
            bind_addr: env_or("API_BIND", "0.0.0.0:8080"),
            log_level: env_or("LOG_LEVEL", "info"),
            trust_proxy: parse_bool("TRUST_PROXY", false)?,
            test_secret: env::var("TEST_SECRET")
                .ok()
                .filter(|v| !v.trim().is_empty()),

            database_url,
            database_max_connections: parse("DATABASE_MAX_CONNECTIONS", 20)?,
            auto_migrate: parse_bool("AUTO_MIGRATE", !app_env.is_production())?,

            jwt_secret,
            access_token_ttl_minutes: positive("ACCESS_TOKEN_TTL_MINUTES", 15)?,
            refresh_token_ttl_days: positive("REFRESH_TOKEN_TTL_DAYS", 14)?,
            otp_pepper,
            code_pepper,

            otp_ttl_seconds: positive("OTP_TTL_SECONDS", 120)?,
            otp_max_attempts: parse("OTP_MAX_ATTEMPTS", 5)?,
            otp_resend_cooldown_seconds: positive("OTP_RESEND_COOLDOWN_SECONDS", 60)?,
            otp_hourly_limit: positive("OTP_HOURLY_LIMIT", 5)?,
            skip_otp: parse_bool("SKIP_OTP", false)?,
            code_ttl_seconds: positive("CODE_TTL_SECONDS", 600)?,
            code_max_attempts: parse("CODE_MAX_ATTEMPTS", 5)?,
            code_resend_cooldown_seconds: positive("CODE_RESEND_COOLDOWN_SECONDS", 120)?,
            code_hourly_limit: positive("CODE_HOURLY_LIMIT", 3)?,

            cookie_domain,
            cookie_secure,
            cookie_same_site,

            payment_provider,
            zibal_merchant: env_or("ZIBAL_MERCHANT", "zibal"),
            zibal_base_url: env_or("ZIBAL_BASE_URL", "https://gateway.zibal.ir"),
            zibal_callback_url: env_or(
                "ZIBAL_CALLBACK_URL",
                "http://localhost:8080/api/v1/payments/callback",
            ),
            zibal_sandbox: parse_bool("ZIBAL_SANDBOX", true)?,

            sms_provider,
            melipayamak_username: optional("MELIPAYAMAK_USERNAME"),
            melipayamak_password: optional("MELIPAYAMAK_PASSWORD"),
            melipayamak_from: optional("MELIPAYAMAK_FROM"),
            melipayamak_otp_body_id: optional("MELIPAYAMAK_OTP_BODY_ID"),
            melipayamak_handover_body_id: optional("MELIPAYAMAK_HANDOVER_BODY_ID"),
            melipayamak_return_body_id: optional("MELIPAYAMAK_RETURN_BODY_ID"),
            melipayamak_due_body_id: optional("MELIPAYAMAK_DUE_BODY_ID"),
            melipayamak_overdue_body_id: optional("MELIPAYAMAK_OVERDUE_BODY_ID"),

            storage_provider,
            storage_local_dir: PathBuf::from(env_or("STORAGE_LOCAL_DIR", "./uploads")),
            s3_endpoint: env_or("S3_ENDPOINT", "http://localhost:9002"),
            s3_region: env_or("S3_REGION", "us-east-1"),
            s3_access_key: env_or("S3_ACCESS_KEY", "minioadmin"),
            s3_secret_key: env_or("S3_SECRET_KEY", "minioadmin"),
            s3_bucket_public: env_or("S3_BUCKET_PUBLIC", "bss-public"),
            s3_bucket_private: env_or("S3_BUCKET_PRIVATE", "bss-private"),
            s3_public_base_url: env_or("S3_PUBLIC_BASE_URL", "http://localhost:9002/bss-public"),
            s3_signed_url_ttl_seconds: parse("S3_SIGNED_URL_TTL_SECONDS", 600)?,

            max_image_bytes: parse("MAX_IMAGE_BYTES", 5_242_880)?,
            max_book_images: parse("MAX_BOOK_IMAGES", 3)?,
            max_dispute_evidence: parse("MAX_DISPUTE_EVIDENCE", 5)?,

            jobs_enabled: parse_bool("JOBS_ENABLED", true)?,
            job_tick_seconds: positive("JOB_TICK_SECONDS", 60)?,

            rate_global_per_minute: parse("RATE_GLOBAL_PER_MINUTE", 120)?,
            rate_auth_per_minute: parse("RATE_AUTH_PER_MINUTE", 20)?,
            rate_upload_per_minute: parse("RATE_UPLOAD_PER_MINUTE", 10)?,
        };

        config.validate()?;
        Ok(config)
    }

    fn validate(&self) -> Result<(), ConfigError> {
        if self.app_env.is_production() {
            if !self.cookie_secure {
                return Err(ConfigError::new("COOKIE_SECURE must be true in production"));
            }
            if self.app_url.scheme() != "https" {
                return Err(ConfigError::new("APP_URL must use https in production"));
            }
            if self.payment_provider == PaymentProviderKind::Mock {
                return Err(ConfigError::new(
                    "PAYMENT_PROVIDER=mock is refused in production",
                ));
            }
            if self.sms_provider == SmsProviderKind::Mock {
                return Err(ConfigError::new(
                    "SMS_PROVIDER=mock is refused in production",
                ));
            }
            if self.storage_provider == StorageProviderKind::Mock {
                return Err(ConfigError::new(
                    "STORAGE_PROVIDER=mock is refused in production",
                ));
            }
            if self.skip_otp {
                return Err(ConfigError::new("SKIP_OTP=true is refused in production"));
            }
        }
        if self.sms_provider == SmsProviderKind::Melipayamak {
            let missing = self.melipayamak_username.is_none()
                || self.melipayamak_password.is_none()
                || self.melipayamak_from.is_none()
                || self.melipayamak_otp_body_id.is_none();
            if missing {
                return Err(ConfigError::new(
                    "Melipayamak requires username, password, from, and OTP body id",
                ));
            }
        }
        if self.otp_max_attempts <= 0 || self.code_max_attempts <= 0 {
            return Err(ConfigError::new("attempt limits must be positive"));
        }
        if self.database_max_connections == 0 || self.job_tick_seconds == 0 {
            return Err(ConfigError::new(
                "connection and tick limits must be positive",
            ));
        }
        Ok(())
    }

    pub fn is_test_env(&self) -> bool {
        self.app_env.test_endpoints_enabled()
    }
}

#[derive(Debug)]
pub struct ConfigError {
    message: String,
}

impl ConfigError {
    fn new(message: impl Into<String>) -> Self {
        Self {
            message: message.into(),
        }
    }
}

impl fmt::Display for ConfigError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message)
    }
}

impl std::error::Error for ConfigError {}

fn required(key: &str) -> Result<String, ConfigError> {
    match env::var(key) {
        Ok(value) if !value.trim().is_empty() => Ok(value),
        _ => Err(ConfigError::new(format!("{key} is required"))),
    }
}

fn optional(key: &str) -> Option<String> {
    env::var(key)
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
}

fn env_or(key: &str, default: &str) -> String {
    env::var(key)
        .map(|v| v.trim().to_string())
        .unwrap_or_else(|_| default.to_string())
}

fn parse<T>(key: &str, default: T) -> Result<T, ConfigError>
where
    T: std::str::FromStr,
    T::Err: fmt::Display,
{
    match env::var(key) {
        Ok(raw) if !raw.trim().is_empty() => raw
            .trim()
            .parse()
            .map_err(|err| ConfigError::new(format!("invalid {key}: {err}"))),
        _ => Ok(default),
    }
}

fn positive<T>(key: &str, default: T) -> Result<T, ConfigError>
where
    T: std::str::FromStr + PartialOrd + Default + fmt::Display + Copy,
    T::Err: fmt::Display,
{
    let value = parse(key, default)?;
    if value <= T::default() {
        return Err(ConfigError::new(format!("{key} must be positive")));
    }
    Ok(value)
}

fn parse_bool(key: &str, default: bool) -> Result<bool, ConfigError> {
    match env::var(key) {
        Ok(raw) => match raw.trim().to_ascii_lowercase().as_str() {
            "1" | "true" | "yes" | "on" => Ok(true),
            "0" | "false" | "no" | "off" => Ok(false),
            other => Err(ConfigError::new(format!("invalid {key} '{other}'"))),
        },
        Err(_) => Ok(default),
    }
}

fn parse_url(key: &str, default: &str) -> Result<Url, ConfigError> {
    let raw = env_or(key, default);
    Url::parse(&raw).map_err(|err| ConfigError::new(format!("invalid {key}: {err}")))
}
