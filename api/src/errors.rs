use axum::http::{header, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use sea_orm::DbErr;
use serde::Serialize;
use serde_json::{json, Value};

use crate::utils::request_id;

pub type AppResult<T> = std::result::Result<T, AppError>;

#[derive(Debug, Clone)]
pub enum AppError {
    AuthInvalidPhone,
    AuthCodeExpired,
    AuthCodeInvalid { attempts_remaining: i16 },
    AuthTooManyAttempts,
    AuthRateLimited { retry_after_seconds: u64 },
    AccountInactive,
    Unauthorized,
    AdminAccessDenied,
    CsrfRejected,
    Forbidden,
    ProfileNameInvalid,
    ProfileIncomplete,
    ProfileImageInvalid,
    ProfileHasActiveLoans,
    UploadFailed,
    LimitExceeded { retry_after_seconds: Option<u64> },
    BookInvalid,
    BookImageInvalid,
    BookImageLimit,
    BookOnLoan,
    BookLimit,
    BookFilterInvalid,
    BookNotFound,
    RequestNotAvailable,
    RequestOwnBook,
    ActiveLoanLimit,
    DuplicateRequest,
    InvalidState,
    RequestAlreadyHandled,
    RequestNotFound,
    PaymentDeadlinePassed,
    AlreadyPaid,
    PaymentProviderFailed,
    PaymentNotVerified,
    PaymentNotAllowed,
    RefundAfterHandover,
    AlreadyRefunded,
    RefundFailed,
    CodeInvalid { attempts_remaining: i16 },
    CodeExpired,
    CodeTooManyAttempts,
    CodeCooldown { retry_after_seconds: u64 },
    CodeNotAllowed,
    RenewAlready,
    RenewNotAllowed,
    RenewForbidden,
    RatingOnlyCompleted,
    RatingDuplicate,
    RatingWindowClosed,
    RatingCommentInvalid,
    DisputeForbidden,
    DisputeWindowClosed,
    DisputeOpenExists,
    DisputeOverCap,
    DisputeEvidenceInvalid,
    SmsFailed,
    Validation { details: Value },
    NotFound,
    Conflict,
    Internal,
}

impl AppError {
    pub fn validation_field(field: &str, message: &str) -> Self {
        Self::Validation {
            details: json!({ "fields": [{ "field": field, "message": message }] }),
        }
    }

    pub fn code(&self) -> &'static str {
        match self {
            Self::AuthInvalidPhone => "AUTH_001",
            Self::AuthCodeExpired => "AUTH_002",
            Self::AuthCodeInvalid { .. } => "AUTH_003",
            Self::AuthTooManyAttempts => "AUTH_004",
            Self::AuthRateLimited { .. } => "AUTH_005",
            Self::AccountInactive => "AUTH_006",
            Self::Unauthorized => "AUTH_007",
            Self::AdminAccessDenied => "AUTH_008",
            Self::CsrfRejected => "AUTH_009",
            Self::Forbidden => "AUTHZ_001",
            Self::ProfileNameInvalid => "PROFILE_001",
            Self::ProfileIncomplete => "PROFILE_001",
            Self::ProfileImageInvalid => "PROFILE_002",
            Self::ProfileHasActiveLoans => "PROFILE_003",
            Self::UploadFailed => "UPLOAD_001",
            Self::LimitExceeded { .. } => "LIMIT_001",
            Self::BookInvalid => "BOOK_001",
            Self::BookImageInvalid => "BOOK_002",
            Self::BookImageLimit => "BOOK_003",
            Self::BookOnLoan => "BOOK_004",
            Self::BookLimit => "BOOK_005",
            Self::BookFilterInvalid => "BOOK_006",
            Self::BookNotFound => "BOOK_007",
            Self::RequestNotAvailable => "REQ_001",
            Self::RequestOwnBook => "REQ_002",
            Self::ActiveLoanLimit => "REQ_003",
            Self::DuplicateRequest => "REQ_004",
            Self::InvalidState => "REQ_005",
            Self::RequestAlreadyHandled => "REQ_006",
            Self::RequestNotFound => "REQ_007",
            Self::PaymentDeadlinePassed => "PAY_001",
            Self::AlreadyPaid => "PAY_002",
            Self::PaymentProviderFailed => "PAY_003",
            Self::PaymentNotVerified => "PAY_004",
            Self::PaymentNotAllowed => "PAY_005",
            Self::RefundAfterHandover => "REFUND_001",
            Self::AlreadyRefunded => "REFUND_002",
            Self::RefundFailed => "REFUND_003",
            Self::CodeInvalid { .. } => "CODE_001",
            Self::CodeExpired => "CODE_002",
            Self::CodeTooManyAttempts => "CODE_003",
            Self::CodeCooldown { .. } => "CODE_004",
            Self::CodeNotAllowed => "CODE_005",
            Self::RenewAlready => "RENEW_001",
            Self::RenewNotAllowed => "RENEW_002",
            Self::RenewForbidden => "RENEW_003",
            Self::RatingOnlyCompleted => "RATE_001",
            Self::RatingDuplicate => "RATE_002",
            Self::RatingWindowClosed => "RATE_003",
            Self::RatingCommentInvalid => "RATE_004",
            Self::DisputeForbidden => "DISP_001",
            Self::DisputeWindowClosed => "DISP_002",
            Self::DisputeOpenExists => "DISP_003",
            Self::DisputeOverCap => "DISP_004",
            Self::DisputeEvidenceInvalid => "DISP_005",
            Self::SmsFailed => "SMS_001",
            Self::Validation { .. } => "VALIDATION_001",
            Self::NotFound => "NOT_FOUND_001",
            Self::Conflict => "CONFLICT_001",
            Self::Internal => "INTERNAL_001",
        }
    }

    pub fn status(&self) -> StatusCode {
        match self {
            Self::AuthInvalidPhone
            | Self::AuthCodeInvalid { .. }
            | Self::CodeInvalid { .. }
            | Self::ProfileNameInvalid
            | Self::ProfileImageInvalid
            | Self::UploadFailed
            | Self::BookInvalid
            | Self::BookImageInvalid
            | Self::BookImageLimit
            | Self::BookLimit
            | Self::BookFilterInvalid
            | Self::RequestOwnBook
            | Self::PaymentNotVerified
            | Self::RatingCommentInvalid
            | Self::DisputeEvidenceInvalid
            | Self::Validation { .. } => StatusCode::BAD_REQUEST,
            Self::Unauthorized => StatusCode::UNAUTHORIZED,
            Self::AccountInactive
            | Self::AdminAccessDenied
            | Self::CsrfRejected
            | Self::Forbidden
            | Self::ProfileIncomplete
            | Self::RenewForbidden
            | Self::DisputeForbidden => StatusCode::FORBIDDEN,
            Self::BookNotFound | Self::RequestNotFound | Self::NotFound => StatusCode::NOT_FOUND,
            Self::AuthCodeExpired | Self::CodeExpired => StatusCode::GONE,
            Self::AuthTooManyAttempts
            | Self::AuthRateLimited { .. }
            | Self::LimitExceeded { .. }
            | Self::CodeTooManyAttempts
            | Self::CodeCooldown { .. } => StatusCode::TOO_MANY_REQUESTS,
            Self::DisputeOverCap => StatusCode::UNPROCESSABLE_ENTITY,
            Self::PaymentProviderFailed | Self::RefundFailed | Self::SmsFailed => {
                StatusCode::BAD_GATEWAY
            }
            Self::Internal => StatusCode::INTERNAL_SERVER_ERROR,
            Self::ProfileHasActiveLoans
            | Self::BookOnLoan
            | Self::RequestNotAvailable
            | Self::ActiveLoanLimit
            | Self::DuplicateRequest
            | Self::InvalidState
            | Self::RequestAlreadyHandled
            | Self::PaymentDeadlinePassed
            | Self::AlreadyPaid
            | Self::PaymentNotAllowed
            | Self::RefundAfterHandover
            | Self::AlreadyRefunded
            | Self::CodeNotAllowed
            | Self::RenewAlready
            | Self::RenewNotAllowed
            | Self::RatingOnlyCompleted
            | Self::RatingDuplicate
            | Self::RatingWindowClosed
            | Self::DisputeWindowClosed
            | Self::DisputeOpenExists
            | Self::Conflict => StatusCode::CONFLICT,
        }
    }

    pub fn message(&self) -> &'static str {
        match self {
            Self::AuthInvalidPhone => "شماره موبایل معتبر نیست.",
            Self::AuthCodeExpired => "کد تأیید منقضی شده است. دوباره درخواست دهید.",
            Self::AuthCodeInvalid { .. } => "کد تأیید صحیح نیست.",
            Self::AuthTooManyAttempts => "تعداد تلاش‌ها بیش از حد مجاز است.",
            Self::AuthRateLimited { .. } => "درخواست بیش از حد؛ کمی بعد تلاش کنید.",
            Self::AccountInactive => "حساب شما غیرفعال است.",
            Self::Unauthorized => "نشست شما منقضی شده است.",
            Self::AdminAccessDenied => "دسترسی به پنل مدیریت ندارید.",
            Self::CsrfRejected => "درخواست نامعتبر است.",
            Self::Forbidden => "اجازه انجام این عملیات را ندارید.",
            Self::ProfileNameInvalid => "نام نمایشی باید بین ۲ تا ۴۰ کاراکتر باشد.",
            Self::ProfileIncomplete => "برای انجام این کار ابتدا پروفایل خود را کامل کنید.",
            Self::ProfileImageInvalid => "تصویر نامعتبر است.",
            Self::ProfileHasActiveLoans => "تا پایان امانت‌های فعال نمی‌توانید حساب را غیرفعال کنید.",
            Self::UploadFailed => "آپلود فایل ناموفق بود؛ دوباره تلاش کنید.",
            Self::LimitExceeded { .. } => "درخواست بیش از حد مجاز.",
            Self::BookInvalid => "اطلاعات کتاب ناقص یا نامعتبر است.",
            Self::BookImageInvalid => "تصویر کتاب نامعتبر است (JPEG/PNG/WebP تا ۵ مگابایت).",
            Self::BookImageLimit => "حداکثر ۳ تصویر مجاز است.",
            Self::BookOnLoan => "این کتاب در حال حاضر در امانت است.",
            Self::BookLimit => "به سقف تعداد کتاب‌های فعال رسیده‌اید.",
            Self::BookFilterInvalid => "فیلتر جست‌وجو نامعتبر است.",
            Self::BookNotFound => "کتاب یافت نشد.",
            Self::RequestNotAvailable => "این کتاب در حال حاضر قابل درخواست نیست.",
            Self::RequestOwnBook => "نمی‌توانید کتاب خودتان را درخواست کنید.",
            Self::ActiveLoanLimit => "حداکثر ۲ امانت فعال هم‌زمان مجاز است.",
            Self::DuplicateRequest => "درخواست باز برای این کتاب دارید.",
            Self::InvalidState => "این عملیات در وضعیت فعلی مجاز نیست.",
            Self::RequestAlreadyHandled => "این درخواست قبلاً بررسی شده است.",
            Self::RequestNotFound => "درخواست یافت نشد.",
            Self::PaymentDeadlinePassed => "مهلت پرداخت به پایان رسیده است.",
            Self::AlreadyPaid => "این امانت قبلاً پرداخت شده است.",
            Self::PaymentProviderFailed => "اتصال به درگاه پرداخت ناموفق بود.",
            Self::PaymentNotVerified => "پرداخت تأیید نشد.",
            Self::PaymentNotAllowed => "پرداخت در وضعیت فعلی امکان‌پذیر نیست.",
            Self::RefundAfterHandover => "پس از ثبت تحویل، مبلغ قابل استرداد نیست.",
            Self::AlreadyRefunded => "این پرداخت قبلاً بازپرداخت شده است.",
            Self::RefundFailed => "بازپرداخت ناموفق بود؛ تیم پشتیبانی پیگیری می‌کند.",
            Self::CodeInvalid { .. } => "کد صحیح نیست.",
            Self::CodeExpired => "کد منقضی شده است؛ کد جدید بگیرید.",
            Self::CodeTooManyAttempts => "تعداد تلاش‌ها بیش از حد مجاز است.",
            Self::CodeCooldown { .. } => "کمی صبر کنید و دوباره تلاش کنید.",
            Self::CodeNotAllowed => "این عملیات در وضعیت یا نقش فعلی مجاز نیست.",
            Self::RenewAlready => "این امانت قبلاً یک‌بار تمدید شده است.",
            Self::RenewNotAllowed => "در وضعیت فعلی امکان تمدید نیست.",
            Self::RenewForbidden => "شما طرف مجاز این تمدید نیستید.",
            Self::RatingOnlyCompleted => "امتیازدهی فقط پس از پایان امانت ممکن است.",
            Self::RatingDuplicate => "قبلاً امتیاز داده‌اید.",
            Self::RatingWindowClosed => "مهلت امتیازدهی به پایان رسیده است.",
            Self::RatingCommentInvalid => "متن نظر نامعتبر است.",
            Self::DisputeForbidden => "شما در این امانت مشارکت‌کننده نیستید.",
            Self::DisputeWindowClosed => "مهلت ثبت اختلاف به پایان رسیده است.",
            Self::DisputeOpenExists => "پرونده باز برای این امانت وجود دارد.",
            Self::DisputeOverCap => "مبلغ جبران بیش از سقف مجاز است.",
            Self::DisputeEvidenceInvalid => "مدارک ارسالی نامعتبر است.",
            Self::SmsFailed => "ارسال پیامک ناموفق بود؛ دوباره تلاش کنید.",
            Self::Validation { .. } => "ورودی نامعتبر است.",
            Self::NotFound => "موردی یافت نشد.",
            Self::Conflict => "عملیات با وضعیت فعلی تناقض دارد.",
            Self::Internal => "خطای غیرمنتظره؛ دوباره تلاش کنید.",
        }
    }

    pub fn details(&self) -> Option<Value> {
        match self {
            Self::AuthCodeInvalid { attempts_remaining }
            | Self::CodeInvalid { attempts_remaining } => {
                Some(json!({ "attempts_left": attempts_remaining }))
            }
            Self::AuthRateLimited {
                retry_after_seconds,
            }
            | Self::CodeCooldown {
                retry_after_seconds,
            } => Some(json!({ "retry_after_seconds": retry_after_seconds })),
            Self::LimitExceeded {
                retry_after_seconds,
            } => retry_after_seconds.map(|seconds| json!({ "retry_after_seconds": seconds })),
            Self::Validation { details } => Some(details.clone()),
            _ => None,
        }
    }

    pub fn retry_after_seconds(&self) -> Option<u64> {
        match self {
            Self::AuthRateLimited {
                retry_after_seconds,
            }
            | Self::CodeCooldown {
                retry_after_seconds,
            } => Some(*retry_after_seconds),
            Self::LimitExceeded {
                retry_after_seconds,
            } => *retry_after_seconds,
            _ => None,
        }
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let status = self.status();
        let code = self.code();
        let request_id = request_id::current();
        if status.is_server_error() {
            tracing::error!(request_id = %request_id, error_code = code, "request failed");
        } else if status == StatusCode::UNAUTHORIZED || status == StatusCode::FORBIDDEN {
            tracing::warn!(request_id = %request_id, error_code = code, "request denied");
        }

        let body = ErrorEnvelope {
            error: ErrorBody {
                code,
                message: self.message(),
                details: self.details(),
                request_id,
            },
        };
        let mut response = (status, Json(body)).into_response();
        if let Some(seconds) = self.retry_after_seconds() {
            if let Ok(value) = HeaderValue::from_str(&seconds.to_string()) {
                response.headers_mut().insert(header::RETRY_AFTER, value);
            }
        }
        response
    }
}

impl From<DbErr> for AppError {
    fn from(err: DbErr) -> Self {
        let kind = match err {
            DbErr::RecordNotFound(_) => "record_not_found",
            DbErr::Query(_) => "query",
            DbErr::Conn(_) => "connection",
            DbErr::Exec(_) => "execute",
            DbErr::Migration(_) => "migration",
            DbErr::RecordNotInserted => "not_inserted",
            DbErr::RecordNotUpdated => "not_updated",
            DbErr::Json(_) => "json",
            DbErr::Type(_) => "type",
            DbErr::Custom(_) => "custom",
            _ => "database",
        };
        tracing::error!(request_id = %request_id::current(), error_kind = kind, "database error");
        Self::Internal
    }
}

#[derive(Serialize)]
struct ErrorEnvelope {
    error: ErrorBody,
}

#[derive(Serialize)]
struct ErrorBody {
    code: &'static str,
    message: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    details: Option<Value>,
    request_id: String,
}
