import type {
  Availability,
  BookCondition,
  BookStatus,
  DisputeStatus,
  DisputeType,
  LedgerType,
  LoanStatus,
  PaymentStatus,
  RefundStatus,
  RequestStatus,
  SmsLogEntry,
  UserStatus,
  AdminRole,
} from "@/lib/types";

export type Tone =
  | "neutral"
  | "primary"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info";

export interface StatusMeta {
  label: string;
  tone: Tone;
}

function meta(map: Record<string, StatusMeta>, key: string): StatusMeta {
  return map[key] ?? { label: key, tone: "neutral" };
}

const bookStatusMap: Record<BookStatus, StatusMeta> = {
  active: { label: "منتشرشده", tone: "success" },
  paused: { label: "متوقف", tone: "warning" },
  hidden: { label: "پنهان‌شده توسط مدیر", tone: "danger" },
  removed: { label: "حذف‌شده", tone: "neutral" },
};

const availabilityMap: Record<Availability, StatusMeta> = {
  available: { label: "آمادهٔ امانت", tone: "success" },
  awaiting_payment: { label: "در انتظار پرداخت", tone: "warning" },
  on_loan: { label: "در امانت", tone: "info" },
  paused: { label: "موقتاً متوقف", tone: "neutral" },
  removed: { label: "ناموجود", tone: "neutral" },
};

const conditionMap: Record<BookCondition, StatusMeta> = {
  new: { label: "نو", tone: "success" },
  good: { label: "در وضعیت خوب", tone: "primary" },
  fair: { label: "قابل قبول", tone: "warning" },
  damaged: { label: "آسیب‌دیده", tone: "danger" },
};

const requestStatusMap: Record<RequestStatus, StatusMeta> = {
  pending: { label: "در انتظار پاسخ", tone: "warning" },
  accepted: { label: "پذیرفته‌شده", tone: "success" },
  rejected: { label: "ردشده", tone: "neutral" },
  expired: { label: "منقضی‌شده", tone: "neutral" },
  cancelled: { label: "لغوشده", tone: "neutral" },
};

const loanStatusMap: Record<LoanStatus, StatusMeta> = {
  awaiting_payment: { label: "در انتظار پرداخت", tone: "warning" },
  awaiting_handover: { label: "در انتظار تحویل", tone: "info" },
  active: { label: "در امانت", tone: "primary" },
  completed: { label: "تکمیل‌شده", tone: "success" },
  cancelled: { label: "لغوشده", tone: "neutral" },
  expired: { label: "منقضی‌شده", tone: "neutral" },
};

const paymentStatusMap: Record<PaymentStatus, StatusMeta> = {
  pending: { label: "پرداخت‌نشده", tone: "warning" },
  paid: { label: "پرداخت‌شده", tone: "success" },
  refunded: { label: "بازپرداخت‌شده", tone: "info" },
  failed: { label: "ناموفق", tone: "danger" },
};

const refundStatusMap: Record<RefundStatus, StatusMeta> = {
  none: { label: "بدون بازگشت وجه", tone: "neutral" },
  processing: { label: "در حال بازگشت وجه", tone: "info" },
  refunded: { label: "وجه بازگردانده شد", tone: "success" },
  failed: { label: "خطا در بازگشت وجه", tone: "danger" },
};

const disputeStatusMap: Record<DisputeStatus, StatusMeta> = {
  open: { label: "باز", tone: "warning" },
  under_review: { label: "در حال بررسی", tone: "info" },
  resolved_no_action: { label: "رسیدگی‌شده — بدون جبران", tone: "success" },
  resolved_compensated: { label: "رسیدگی‌شده — با جبران", tone: "success" },
  closed: { label: "بسته", tone: "neutral" },
};

const disputeTypeMap: Record<DisputeType, StatusMeta> = {
  damage: { label: "آسیب به کتاب", tone: "warning" },
  loss: { label: "مفقودی کتاب", tone: "danger" },
  other: { label: "سایر", tone: "neutral" },
};

const userStatusMap: Record<UserStatus, StatusMeta> = {
  pending_profile: { label: "پروفایل ناقص", tone: "warning" },
  active: { label: "فعال", tone: "success" },
  suspended: { label: "مسدود", tone: "danger" },
  deactivated: { label: "غیرفعال", tone: "neutral" },
};

const renewalMap: Record<string, StatusMeta> = {
  none: { label: "بدون درخواست تمدید", tone: "neutral" },
  requested: { label: "تمدید در انتظار تأیید صاحب کتاب", tone: "warning" },
  approved: { label: "تمدید شده", tone: "success" },
  rejected: { label: "تمدید رد شده", tone: "neutral" },
};

const ledgerTypeMap: Record<LedgerType, StatusMeta> = {
  contribution_in: { label: "سهم صندوق از مشارکت", tone: "success" },
  commission_in: { label: "سهم پلتفرم از مشارکت", tone: "success" },
  compensation_out: { label: "پرداخت جبران خسارت", tone: "danger" },
  refund_reversal: { label: "برگشت وجه", tone: "warning" },
  adjustment: { label: "اصلاح دستی", tone: "info" },
};

const smsTypeMap: Record<SmsLogEntry["type"], StatusMeta> = {
  otp: { label: "کد ورود", tone: "info" },
  handover: { label: "کد تحویل", tone: "primary" },
  return: { label: "کد بازگشت", tone: "primary" },
  other: { label: "سایر", tone: "neutral" },
};

const smsStatusMap: Record<SmsLogEntry["status"], StatusMeta> = {
  sent: { label: "ارسال‌شده", tone: "success" },
  failed: { label: "ناموفق", tone: "danger" },
};

const adminRoleMap: Record<AdminRole, string> = {
  admin: "مدیر کل",
  support: "پشتیبانی",
  dispute_reviewer: "بررسی‌کنندهٔ اختلاف",
};

export const status = {
  book: (key: BookStatus) => meta(bookStatusMap, key),
  availability: (key: Availability) => meta(availabilityMap, key),
  condition: (key: BookCondition) => meta(conditionMap, key),
  request: (key: RequestStatus) => meta(requestStatusMap, key),
  loan: (key: LoanStatus) => meta(loanStatusMap, key),
  payment: (key: PaymentStatus) => meta(paymentStatusMap, key),
  refund: (key: RefundStatus) => meta(refundStatusMap, key),
  dispute: (key: DisputeStatus) => meta(disputeStatusMap, key),
  disputeType: (key: DisputeType) => meta(disputeTypeMap, key),
  user: (key: UserStatus) => meta(userStatusMap, key),
  renewal: (key: string) => meta(renewalMap, key),
  ledger: (key: LedgerType) => meta(ledgerTypeMap, key),
  smsType: (key: SmsLogEntry["type"]) => meta(smsTypeMap, key),
  smsStatus: (key: SmsLogEntry["status"]) => meta(smsStatusMap, key),
  adminRole: (key: AdminRole) => adminRoleMap[key] ?? key,
};

export function loanStatusMeta(loan: {
  status: LoanStatus;
  overdue_days: number;
}): StatusMeta {
  if (loan.status === "active" && loan.overdue_days > 0) {
    return { label: `دیرکرد ${toFa(loan.overdue_days)} روز`, tone: "danger" };
  }
  return status.loan(loan.status);
}

function toFa(n: number): string {
  return String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

export function conditionLabel(value: BookCondition): string {
  return status.condition(value).label;
}

export function durationLabel(days: number): string {
  return `${toFa(days)} روز`;
}
