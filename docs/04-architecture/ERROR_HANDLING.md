# Error Handling

## 1. Response Envelope

All API errors use one JSON shape:

```json
{
  "error": {
    "code": "BOOK_004",
    "message": "این کتاب در حال حاضر در امانت است.",
    "details": { "field": "status" },
    "request_id": "01J..."
  }
}
```

- `code` — stable machine identifier (catalog below). Clients branch on this, never text.
- `message` — Persian, safe to show to users; no internals, no SQL, no PII.
- `details` — optional object (field errors, limits, retry_after).
- `request_id` — matches the `X-Request-Id` response header and logs.

Success responses are plain payloads (`{ "data": ... }` for lists) — no error key.
Validation errors may return multiple `details.fields[]` entries.

## 2. HTTP Status Mapping

| Status | Use |
|---|---|
| 200 | success |
| 201 | created |
| 204 | deleted/no-content |
| 400 | validation, malformed JSON, bad filter |
| 401 | missing/expired/invalid session |
| 403 | authenticated but not allowed (role/ownership/CSRF/suspended) |
| 404 | resource not found or intentionally hidden |
| 409 | state conflict (already accepted, already rated, duplicate open dispute) |
| 410 | expired resource (expired OTP challenge) |
| 422 | semantically invalid (e.g., compensation over cap) |
| 429 | rate limited (`details.retry_after_seconds`) |
| 500 | unexpected server error (request_id only) |
| 502/503 | provider unavailable (payment/SMS/storage) |

## 3. Error Code Catalog

### Auth & access

| Code | HTTP | Message (fa) | Notes |
|---|---|---|---|
| AUTH_001 | 400 | شماره موبایل معتبر نیست. | normalization failed |
| AUTH_002 | 410 | کد تأیید منقضی شده است. دوباره درخواست دهید. | TTL passed |
| AUTH_003 | 400 | کد تأیید صحیح نیست. | attempts remaining in details |
| AUTH_004 | 429 | تعداد تلاش‌ها بیش از حد مجاز است. | challenge invalidated |
| AUTH_005 | 429 | درخواست بیش از حد؛ کمی بعد تلاش کنید. | resend/global auth limit |
| AUTH_006 | 403 | حساب شما غیرفعال است. | suspended/deactivated |
| AUTH_007 | 401 | نشست شما منقضی شده است. | login again |
| AUTH_008 | 403 | دسترسی به پنل مدیریت ندارید. | admin login rejection |
| AUTH_009 | 403 | درخواست نامعتبر است. | CSRF header/origin |
| AUTHZ_001 | 403 | اجازه انجام این عملیات را ندارید. | role/ownership |

### Profile & uploads

| Code | HTTP | Message (fa) |
|---|---|---|
| PROFILE_001 | 400 | نام نمایشی باید بین ۲ تا ۴۰ کاراکتر باشد. |
| PROFILE_002 | 400 | تصویر نامعتبر است. |
| PROFILE_003 | 409 | تا پایان امانت‌های فعال نمی‌توانید حساب را غیرفعال کنید. |
| UPLOAD_001 | 502 | آپلود فایل ناموفق بود؛ دوباره تلاش کنید. |
| LIMIT_001 | 429 | درخواست بیش از حد مجاز. |

`PROFILE_001` is also the code for a lending action attempted before onboarding is
complete: the API returns 403 with the message «برای انجام این کار ابتدا پروفایل خود را
کامل کنید.» (same stable code, context-specific message).

### Books

| Code | HTTP | Message (fa) |
|---|---|---|
| BOOK_001 | 400 | اطلاعات کتاب ناقص یا نامعتبر است. |
| BOOK_002 | 400 | تصویر کتاب نامعتبر است (JPEG/PNG/WebP تا ۵ مگابایت). |
| BOOK_003 | 400 | حداکثر ۳ تصویر مجاز است. |
| BOOK_004 | 409 | این کتاب در حال حاضر در امانت است. |
| BOOK_005 | 400 | به سقف تعداد کتاب‌های فعال رسیده‌اید. |
| BOOK_006 | 400 | فیلتر جست‌وجو نامعتبر است. |
| BOOK_007 | 404 | کتاب یافت نشد. |

### Requests

| Code | HTTP | Message (fa) |
|---|---|---|
| REQ_001 | 409 | این کتاب در حال حاضر قابل درخواست نیست. |
| REQ_002 | 400 | نمی‌توانید کتاب خودتان را درخواست کنید. |
| REQ_003 | 409 | حداکثر ۲ امانت فعال هم‌زمان مجاز است. |
| REQ_004 | 409 | درخواست باز برای این کتاب دارید. |
| REQ_005 | 409 | این عملیات در وضعیت فعلی مجاز نیست. |
| REQ_006 | 409 | این درخواست قبلاً بررسی شده است. |
| REQ_007 | 404 | درخواست یافت نشد. |

### Payments / refunds

| Code | HTTP | Message (fa) |
|---|---|---|
| PAY_001 | 409 | مهلت پرداخت به پایان رسیده است. |
| PAY_002 | 409 | این امانت قبلاً پرداخت شده است. |
| PAY_003 | 502 | اتصال به درگاه پرداخت ناموفق بود. |
| PAY_004 | 400 | پرداخت تأیید نشد. |
| PAY_005 | 409 | پرداخت در وضعیت فعلی امکان‌پذیر نیست. |
| REFUND_001 | 409 | پس از ثبت تحویل، مبلغ قابل استرداد نیست. |
| REFUND_002 | 409 | این پرداخت قبلاً بازپرداخت شده است. |
| REFUND_003 | 502 | بازپرداخت ناموفق بود؛ تیم پشتیبانی پیگیری می‌کند. |

### Custody codes

| Code | HTTP | Message (fa) |
|---|---|---|
| CODE_001 | 400 | کد صحیح نیست. | remaining attempts in details |
| CODE_002 | 410 | کد منقضی شده است؛ کد جدید بگیرید. |
| CODE_003 | 429 | تعداد تلاش‌ها بیش از حد مجاز است. |
| CODE_004 | 429 | کمی صبر کنید و دوباره تلاش کنید. | cooldown |
| CODE_005 | 409 | این عملیات در وضعیت یا نقش فعلی مجاز نیست. |

### Renewal / rating / dispute

| Code | HTTP | Message (fa) |
|---|---|---|
| RENEW_001 | 409 | این امانت قبلاً یک‌بار تمدید شده است. |
| RENEW_002 | 409 | در وضعیت فعلی امکان تمدید نیست. |
| RENEW_003 | 403 | شما طرف مجاز این تمدید نیستید. |
| RATE_001 | 409 | امتیازدهی فقط پس از پایان امانت ممکن است. |
| RATE_002 | 409 | قبلاً امتیاز داده‌اید. |
| RATE_003 | 409 | مهلت امتیازدهی به پایان رسیده است. |
| RATE_004 | 400 | متن نظر نامعتبر است. |
| DISP_001 | 403 | شما در این امانت مشارکت‌کننده نیستید. |
| DISP_002 | 409 | مهلت ثبت اختلاف به پایان رسیده است. |
| DISP_003 | 409 | پرونده باز برای این امانت وجود دارد. |
| DISP_004 | 422 | مبلغ جبران بیش از سقف مجاز است. |
| DISP_005 | 400 | مدارک ارسالی نامعتبر است. |

### SMS / generic

| Code | HTTP | Message (fa) |
|---|---|---|
| SMS_001 | 503 | ارسال پیامک ناموفق بود؛ دوباره تلاش کنید. |
| VALIDATION_001 | 400 | ورودی نامعتبر است. |
| NOT_FOUND_001 | 404 | موردی یافت نشد. |
| CONFLICT_001 | 409 | عملیات با وضعیت فعلی تناقض دارد. |
| INTERNAL_001 | 500 | خطای غیرمنتظره؛ دوباره تلاش کنید. |

## 4. Handling Rules

- Map domain errors (`AppError` enum) → code/status in one place; handlers never build
  error JSON manually.
- Never include stack traces, SQL, provider payloads, tokens, phones, or codes in responses.
- Log every 5xx with `request_id`, route, user_id (if any), error enum; log 4xx at debug
  except auth failures (warn, no PII).
- 429 responses include `Retry-After` header and `details.retry_after_seconds`.
- Validation: collect all field errors, return once.
- Provider errors: return 502/503 with provider-agnostic message; never surface raw provider
  text; log provider code (not secrets).
- Idempotent operations return the existing result with 200, not an error, except where a
  conflict code is explicitly documented (e.g., REQ_006).

## 5. Client Behavior

- Show `message` directly (already Persian).
- 401 → attempt one silent refresh → retry once → else redirect to `/auth`.
- 403 → show in-place notice; never loop.
- 409 with a state code → refresh the screen state.
- 429 → disable the action until `retry_after_seconds`.
- 5xx → retry button + support reference (`request_id` shown in a collapsible "کد پیگیری").

## 6. Job and Webhook Errors

- Jobs: log `job`, `entity_id`, `attempt`; never throw out of the tick loop.
- Payment callback errors: always return a safe HTML/JSON result that does not leak details;
  payment state is reconciled by server verification, not by the redirect.
- SMS failures: `sms_logs.status = failed`; reviewed by support/admin.
