export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  request_id: string;
}

interface ErrorSpec {
  status: number;
  message: string;
}

export const ERROR_CATALOG: Record<string, ErrorSpec> = {
  AUTH_001: { status: 400, message: "شماره موبایل معتبر نیست." },
  AUTH_002: { status: 410, message: "کد تأیید منقضی شده است. دوباره درخواست دهید." },
  AUTH_003: { status: 400, message: "کد تأیید صحیح نیست." },
  AUTH_004: { status: 429, message: "تعداد تلاش‌ها بیش از حد مجاز است." },
  AUTH_005: { status: 429, message: "درخواست بیش از حد؛ کمی بعد تلاش کنید." },
  AUTH_006: { status: 403, message: "حساب شما غیرفعال است." },
  AUTH_007: { status: 401, message: "نشست شما منقضی شده است." },
  AUTH_008: { status: 403, message: "دسترسی به پنل مدیریت ندارید." },
  AUTH_009: { status: 403, message: "درخواست نامعتبر است." },
  AUTHZ_001: { status: 403, message: "اجازه انجام این عملیات را ندارید." },
  PROFILE_001: { status: 400, message: "نام نمایشی باید بین ۲ تا ۴۰ کاراکتر باشد." },
  PROFILE_002: { status: 400, message: "تصویر نامعتبر است." },
  PROFILE_003: {
    status: 409,
    message: "تا پایان امانت‌های فعال نمی‌توانید حساب را غیرفعال کنید.",
  },
  UPLOAD_001: { status: 502, message: "آپلود فایل ناموفق بود؛ دوباره تلاش کنید." },
  LIMIT_001: { status: 429, message: "درخواست بیش از حد مجاز." },
  BOOK_001: { status: 400, message: "اطلاعات کتاب ناقص یا نامعتبر است." },
  BOOK_002: {
    status: 400,
    message: "تصویر کتاب نامعتبر است (JPEG/PNG/WebP تا ۵ مگابایت).",
  },
  BOOK_003: { status: 400, message: "حداکثر ۳ تصویر مجاز است." },
  BOOK_004: { status: 409, message: "این کتاب در حال حاضر در امانت است." },
  BOOK_005: { status: 400, message: "به سقف تعداد کتاب‌های فعال رسیده‌اید." },
  BOOK_006: { status: 400, message: "فیلتر جست‌وجو نامعتبر است." },
  BOOK_007: { status: 404, message: "کتاب یافت نشد." },
  REQ_001: { status: 409, message: "این کتاب در حال حاضر قابل درخواست نیست." },
  REQ_002: { status: 400, message: "نمی‌توانید کتاب خودتان را درخواست کنید." },
  REQ_003: { status: 409, message: "حداکثر ۲ امانت فعال هم‌زمان مجاز است." },
  REQ_004: { status: 409, message: "درخواست باز برای این کتاب دارید." },
  REQ_005: { status: 409, message: "این عملیات در وضعیت فعلی مجاز نیست." },
  REQ_006: { status: 409, message: "این درخواست قبلاً بررسی شده است." },
  REQ_007: { status: 404, message: "درخواست یافت نشد." },
  PAY_001: { status: 409, message: "مهلت پرداخت به پایان رسیده است." },
  PAY_002: { status: 409, message: "این امانت قبلاً پرداخت شده است." },
  PAY_003: { status: 502, message: "اتصال به درگاه پرداخت ناموفق بود." },
  PAY_004: { status: 400, message: "پرداخت تأیید نشد." },
  PAY_005: { status: 409, message: "پرداخت در وضعیت فعلی امکان‌پذیر نیست." },
  REFUND_001: { status: 409, message: "پس از ثبت تحویل، مبلغ قابل استرداد نیست." },
  REFUND_002: { status: 409, message: "این پرداخت قبلاً بازپرداخت شده است." },
  REFUND_003: {
    status: 502,
    message: "بازپرداخت ناموفق بود؛ تیم پشتیبانی پیگیری می‌کند.",
  },
  CODE_001: { status: 400, message: "کد صحیح نیست." },
  CODE_002: { status: 410, message: "کد منقضی شده است؛ کد جدید بگیرید." },
  CODE_003: { status: 429, message: "تعداد تلاش‌ها بیش از حد مجاز است." },
  CODE_004: { status: 429, message: "کمی صبر کنید و دوباره تلاش کنید." },
  CODE_005: {
    status: 409,
    message: "این عملیات در وضعیت یا نقش فعلی مجاز نیست.",
  },
  RENEW_001: { status: 409, message: "این امانت قبلاً یک‌بار تمدید شده است." },
  RENEW_002: { status: 409, message: "در وضعیت فعلی امکان تمدید نیست." },
  RENEW_003: { status: 403, message: "شما طرف مجاز این تمدید نیستید." },
  RATE_001: { status: 409, message: "امتیازدهی فقط پس از پایان امانت ممکن است." },
  RATE_002: { status: 409, message: "قبلاً امتیاز داده‌اید." },
  RATE_003: { status: 409, message: "مهلت امتیازدهی به پایان رسیده است." },
  RATE_004: { status: 400, message: "متن نظر نامعتبر است." },
  DISP_001: { status: 403, message: "شما در این امانت مشارکت‌کننده نیستید." },
  DISP_002: { status: 409, message: "مهلت ثبت اختلاف به پایان رسیده است." },
  DISP_003: { status: 409, message: "پرونده باز برای این امانت وجود دارد." },
  DISP_004: { status: 422, message: "مبلغ جبران بیش از سقف مجاز است." },
  DISP_005: { status: 400, message: "مدارک ارسالی نامعتبر است." },
  SMS_001: { status: 503, message: "ارسال پیامک ناموفق بود؛ دوباره تلاش کنید." },
  VALIDATION_001: { status: 400, message: "ورودی نامعتبر است." },
  NOT_FOUND_001: { status: 404, message: "موردی یافت نشد." },
  CONFLICT_001: { status: 409, message: "عملیات با وضعیت فعلی تناقض دارد." },
  INTERNAL_001: { status: 500, message: "خطای غیرمنتظره؛ دوباره تلاش کنید." },
};

export class AppError extends Error {
  code: string;
  status: number;
  details?: Record<string, unknown>;

  constructor(code: string, details?: Record<string, unknown>) {
    const spec = ERROR_CATALOG[code] ?? ERROR_CATALOG.INTERNAL_001;
    super(spec.message);
    this.name = "AppError";
    this.code = code;
    this.status = spec.status;
    this.details = details;
  }
}

export function errorPayload(
  code: string,
  requestId: string,
  details?: Record<string, unknown>,
): { error: ApiErrorPayload } {
  const spec = ERROR_CATALOG[code] ?? ERROR_CATALOG.INTERNAL_001;
  return {
    error: {
      code,
      message: spec.message,
      ...(details ? { details } : {}),
      request_id: requestId,
    },
  };
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
