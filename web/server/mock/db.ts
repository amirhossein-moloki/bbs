import type {
  AdminRole,
  BookCondition,
  BookStatus,
  DisputeStatus,
  DisputeType,
  LoanStatus,
  PaymentStatus,
  RefundStatus,
  RequestStatus,
  SettingsValues,
  UserStatus,
} from "@/lib/types";

export interface DbCity {
  id: number;
  name_fa: string;
}

export interface DbCategory {
  id: number;
  name_fa: string;
}

export interface DbUser {
  id: string;
  phone: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  city_id: number;
  status: UserStatus;
  joined_at: string;
  stats: {
    completed_loans: number;
    on_time_returns: number;
    late_returns: number;
    damages: number;
    lost: number;
  };
}

export interface DbAdmin {
  id: string;
  name: string;
  phone: string;
  role: AdminRole;
  is_active?: boolean;
  created_at?: string;
}

export interface DbBookImage {
  id: string;
  url: string;
  sort_order: number;
}

export interface DbBook {
  id: string;
  owner_id: string;
  title: string;
  author: string;
  translator: string | null;
  publisher: string | null;
  isbn: string | null;
  description: string | null;
  category_id: number | null;
  city_id: number;
  condition: BookCondition;
  status: BookStatus;
  duration_days: number;
  estimated_value_irr: number | null;
  images: DbBookImage[];
  created_at: string;
}

export interface DbRequest {
  id: string;
  book_id: string;
  owner_id: string;
  borrower_id: string;
  status: RequestStatus;
  created_at: string;
  expires_at: string;
  responded_at: string | null;
  loan_id: string | null;
  conversation_id: string;
}

export interface DbCode {
  sent_at: string | null;
  expires_at: string | null;
  attempts: number;
  locked: boolean;
  sends: number;
  last_send_at: string | null;
}

export interface DbLoan {
  id: string;
  book_id: string;
  owner_id: string;
  borrower_id: string;
  request_id: string;
  status: LoanStatus;
  created_at: string;
  accepted_at: string;
  payment_deadline_at: string | null;
  handover_at: string | null;
  due_date: string | null;
  returned_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  cancelled_by: string | null;
  renewal_status: "none" | "requested" | "approved" | "rejected";
  renewal_requested_by: string | null;
  renewal_requested_at: string | null;
  renewal_count: number;
  payment_id: string | null;
  refund_status: RefundStatus;
  refunded_at: string | null;
  codes: { handover: DbCode; return: DbCode };
  shared_phone_ids: string[];
}

export interface DbPayment {
  id: string;
  loan_id: string;
  user_id: string;
  amount_irr: number;
  fund_share_percent: number;
  fund_share_irr: number;
  platform_share_irr: number;
  status: PaymentStatus;
  track_id: string;
  reference: string | null;
  created_at: string;
  paid_at: string | null;
  failed_at: string | null;
}

export interface DbLoanEvent {
  id: string;
  loan_id: string;
  type: string;
  title: string;
  actor_id: string | null;
  created_at: string;
}

export interface DbConversation {
  id: string;
  request_id: string;
  loan_id: string | null;
  book_id: string;
  owner_id: string;
  borrower_id: string;
  created_at: string;
}

export interface DbMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  hidden: boolean;
  created_at: string;
  read_by: string[];
}

export interface DbNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  target: string | null;
  read: boolean;
  created_at: string;
}

export interface DbEvidence {
  id: string;
  dispute_id: string;
  url: string;
  created_at: string;
}

export interface DbDisputeEvent {
  id: string;
  dispute_id: string;
  title: string;
  created_at: string;
}

export interface DbDispute {
  id: string;
  loan_id: string;
  opened_by: string;
  type: DisputeType;
  description: string;
  status: DisputeStatus;
  created_at: string;
  updated_at: string;
  claimed_by: string | null;
  claimed_by_name?: string | null;
  decided_at: string | null;
  decision_outcome: "no_action" | "compensate" | null;
  decision_note: string | null;
  compensation_amount_irr: number | null;
  payout_ref?: string | null;
  payout_at?: string | null;
}

export interface DbReport {
  id: string;
  message_id: string;
  reporter_id: string;
  reason: string;
  created_at: string;
}

export interface DbRating {
  id: string;
  loan_id: string;
  rater_id: string;
  ratee_id: string;
  stars: number;
  comment: string | null;
  created_at: string;
  hidden: boolean;
}

export interface DbLedgerEntry {
  id: string;
  ledger: "fund" | "platform";
  type: string;
  amount_irr: number;
  reference: string | null;
  note: string | null;
  actor: string;
  created_at: string;
}

export interface DbAudit {
  id: string;
  admin_id: string;
  actor_name: string;
  action: string;
  target: string;
  before: string | null;
  after: string | null;
  request_id: string;
  created_at: string;
}

export interface DbSmsLog {
  id: string;
  type: "otp" | "handover" | "return" | "other";
  status: "sent" | "failed";
  phone: string;
  provider_ref: string;
  error_category: string | null;
  created_at: string;
}

export interface DbOtp {
  id: string;
  phone: string;
  code: string;
  purpose: "login" | "admin_login";
  created_at: string;
  expires_at: string;
  attempts: number;
}

export interface DbSession {
  id: string;
  user_id: string;
  access_token: string;
  refresh_token: string;
  access_expires_at: number;
  refresh_expires_at: number;
  agent: string;
  created_at: string;
  revoked_at: string | null;
  revoked_reason: string | null;
  previous_refresh_tokens?: string[];
}

export interface DbAdminSession {
  id: string;
  admin_id: string;
  access_token: string;
  refresh_token: string;
  access_expires_at: number;
  refresh_expires_at: number;
  created_at: string;
  revoked_at: string | null;
  previous_refresh_tokens?: string[];
}

export interface Db {
  seededAt: number;
  seq: number;
  cities: DbCity[];
  categories: DbCategory[];
  users: DbUser[];
  admins: DbAdmin[];
  books: DbBook[];
  requests: DbRequest[];
  loans: DbLoan[];
  payments: DbPayment[];
  loanEvents: DbLoanEvent[];
  conversations: DbConversation[];
  messages: DbMessage[];
  notifications: DbNotification[];
  disputes: DbDispute[];
  evidence: DbEvidence[];
  disputeEvents: DbDisputeEvent[];
  ratings: DbRating[];
  settings: SettingsValues;
  ledger: DbLedgerEntry[];
  audit: DbAudit[];
  sms: DbSmsLog[];
  otp: DbOtp[];
  sessions: DbSession[];
  adminSessions: DbAdminSession[];
  reports: DbReport[];
  lastJobsAt?: number;
}

const HOUR = 3600_000;
const DAY = 24 * HOUR;

function iso(offsetMs: number): string {
  return new Date(Date.now() + offsetMs).toISOString();
}

function ago(days: number, extraHours = 0): string {
  return iso(-days * DAY - extraHours * HOUR);
}

function ahead(days: number, extraHours = 0): string {
  return iso(days * DAY + extraHours * HOUR);
}

export function id(prefix: string, n: number): string {
  return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

let counter = 0;
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}`;
}

function bookCover(title: string, author: string, tone: "olive" | "amber" | "ink" | "moss"): string {
  const palette = {
    olive: { bg: "#EAE6D9", band: "#4F6146", text: "#2E352B" },
    amber: { bg: "#F3E7CE", band: "#C98A2E", text: "#42331C" },
    ink: { bg: "#E7E4DC", band: "#3A3A36", text: "#2B2B28" },
    moss: { bg: "#E3E8DC", band: "#5E7350", text: "#2C3527" },
  }[tone];
  const lines = title.length > 16 ? [title.slice(0, 16), title.slice(16, 32)] : [title];
  const textEls = lines
    .map(
      (line, i) =>
        `<text x="140" y="${190 + i * 34}" text-anchor="middle" font-family="Vazirmatn, Tahoma, sans-serif" font-size="24" font-weight="700" fill="${palette.text}">${line}</text>`,
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="380" viewBox="0 0 280 380">
  <rect width="280" height="380" fill="${palette.bg}"/>
  <rect x="18" y="18" width="244" height="344" fill="none" stroke="${palette.band}" stroke-opacity="0.35"/>
  <rect x="18" y="18" width="10" height="344" fill="${palette.band}"/>
  ${textEls}
  <text x="140" y="${190 + lines.length * 34 + 18}" text-anchor="middle" font-family="Vazirmatn, Tahoma, sans-serif" font-size="15" fill="${palette.band}">${author}</text>
  <text x="140" y="330" text-anchor="middle" font-family="Vazirmatn, Tahoma, sans-serif" font-size="12" fill="${palette.band}" opacity="0.7">BSS · کتابخانهٔ محله</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function newCode(): DbCode {
  return {
    sent_at: null,
    expires_at: null,
    attempts: 0,
    locked: false,
    sends: 0,
    last_send_at: null,
  };
}

function seedDb(): Db {
  const sara = id("u", 1);
  const reza = id("u", 2);
  const maryam = id("u", 3);
  const nima = id("u", 4);
  const arash = id("u", 5);
  const admin = id("ad", 1);
  const support = id("ad", 2);
  const reviewer = id("ad", 3);

  const cities: DbCity[] = [
    { id: 1, name_fa: "تهران" },
    { id: 2, name_fa: "کرج" },
    { id: 3, name_fa: "اصفهان" },
    { id: 4, name_fa: "مشهد" },
    { id: 5, name_fa: "شیراز" },
    { id: 6, name_fa: "تبریز" },
  ];

  const categories: DbCategory[] = [
    { id: 1, name_fa: "رمان" },
    { id: 2, name_fa: "داستان کوتاه" },
    { id: 3, name_fa: "تاریخ" },
    { id: 4, name_fa: "فلسفه" },
    { id: 5, name_fa: "روان‌شناسی" },
    { id: 6, name_fa: "کودک و نوجوان" },
    { id: 7, name_fa: "علم و فناوری" },
    { id: 8, name_fa: "شعر" },
  ];

  const users: DbUser[] = [
    {
      id: sara,
      phone: "09121234567",
      display_name: "سارا محمدی",
      avatar_url: null,
      bio: "کتاب‌خوان و علاقه‌مند به رمان‌های ایرانی. کتاب‌هایم را با احتیاط امانت می‌دهم.",
      city_id: 1,
      status: "active",
      joined_at: ago(180),
      stats: { completed_loans: 7, on_time_returns: 7, late_returns: 0, damages: 0, lost: 0 },
    },
    {
      id: reza,
      phone: "09127654321",
      display_name: "رضا کریمی",
      avatar_url: null,
      bio: "دانشجوی ادبیات. بیشتر کتاب‌های تاریخی و فلسفی می‌خوانم.",
      city_id: 1,
      status: "active",
      joined_at: ago(240),
      stats: { completed_loans: 5, on_time_returns: 4, late_returns: 1, damages: 0, lost: 0 },
    },
    {
      id: maryam,
      phone: "09351112233",
      display_name: "مریم احمدی",
      avatar_url: null,
      bio: "معلم و علاقه‌مند به کتاب کودک و نوجوان.",
      city_id: 3,
      status: "active",
      joined_at: ago(320),
      stats: { completed_loans: 12, on_time_returns: 12, late_returns: 0, damages: 0, lost: 0 },
    },
    {
      id: nima,
      phone: "09123334455",
      display_name: "نیما رستمی",
      avatar_url: null,
      bio: "عکاس و کتاب‌خوان.",
      city_id: 1,
      status: "active",
      joined_at: ago(90),
      stats: { completed_loans: 2, on_time_returns: 2, late_returns: 0, damages: 0, lost: 0 },
    },
    {
      id: arash,
      phone: "09129998877",
      display_name: "آرش صادقی",
      avatar_url: null,
      bio: null,
      city_id: 1,
      status: "suspended",
      joined_at: ago(60),
      stats: { completed_loans: 1, on_time_returns: 0, late_returns: 1, damages: 1, lost: 0 },
    },
  ];

  const admins: DbAdmin[] = [
    { id: admin, name: "مدیر سامانه", phone: "09120000001", role: "admin", is_active: true, created_at: ago(180) },
    { id: support, name: "پشتیبانی", phone: "09120000002", role: "support", is_active: true, created_at: ago(150) },
    { id: reviewer, name: "کارشناس اختلاف", phone: "09120000003", role: "dispute_reviewer", is_active: true, created_at: ago(120) },
  ];

  const titles: Array<{
    owner: string;
    title: string;
    author: string;
    translator?: string;
    publisher?: string;
    isbn?: string;
    cat: number;
    city: number;
    condition: BookCondition;
    status: BookStatus;
    tone: "olive" | "amber" | "ink" | "moss";
    desc: string;
    duration: number;
    value: number;
  }> = [
    {
      owner: sara,
      title: "کیمیاگر",
      author: "پائولو کوئلیو",
      translator: "دل‌آرا قهرمان",
      publisher: "درسا",
      isbn: "9789644170266",
      cat: 1,
      city: 1,
      condition: "good",
      status: "active",
      tone: "amber",
      desc: "ترجمهٔ فارسی روان، بدون یادداشت. جلد کمی رنگ‌رفته اما سالم.",
      duration: 30,
      value: 1_500_000,
    },
    {
      owner: sara,
      title: "سووشون",
      author: "سیمین دانشور",
      publisher: "خوارزمی",
      isbn: "9789644870456",
      cat: 1,
      city: 1,
      condition: "good",
      status: "active",
      tone: "olive",
      desc: "چاپ قدیمی انتشارات خوارزمی، سالم و کامل.",
      duration: 30,
      value: 2_000_000,
    },
    {
      owner: sara,
      title: "تاریخ ایران باستان",
      author: "حسن پیرنیا",
      cat: 3,
      city: 1,
      condition: "fair",
      status: "active",
      tone: "ink",
      desc: "دو جلد در یک مجلد. لبهٔ صفحات کمی زرد شده.",
      duration: 45,
      value: 2_500_000,
    },
    {
      owner: sara,
      title: "قصه‌های خوب برای بچه‌های خوب",
      author: "مهدی آذریزدی",
      cat: 6,
      city: 1,
      condition: "good",
      status: "paused",
      tone: "moss",
      desc: "برای مدتی در دسترس نیست؛ در حال جابه‌جایی قفسه.",
      duration: 21,
      value: 800_000,
    },
    {
      owner: reza,
      title: "بوف کور",
      author: "صادق هدایت",
      cat: 1,
      city: 1,
      condition: "fair",
      status: "active",
      tone: "ink",
      desc: "نسخهٔ جیبی، حاشیه‌نویسی ندارد.",
      duration: 21,
      value: 900_000,
    },
    {
      owner: reza,
      title: "ملت عشق",
      author: "الیف شافاک",
      cat: 1,
      city: 1,
      condition: "good",
      status: "active",
      tone: "amber",
      desc: "ترجمهٔ ارسلان فصیحی. سالم.",
      duration: 30,
      value: 2_200_000,
    },
    {
      owner: reza,
      title: "جهان چگونه کار می‌کند",
      author: "دیوید مک‌کی",
      cat: 7,
      city: 1,
      condition: "good",
      status: "active",
      tone: "moss",
      desc: "تصویرسازی‌های رنگی، مناسب نوجوان و بزرگسال.",
      duration: 30,
      value: 3_000_000,
    },
    {
      owner: maryam,
      title: "صد سال تنهایی",
      author: "گابریل گارسیا مارکز",
      cat: 1,
      city: 3,
      condition: "good",
      status: "active",
      tone: "olive",
      desc: "ترجمهٔ کیومرث پارسای. بدون پارگی.",
      duration: 30,
      value: 2_800_000,
    },
    {
      owner: maryam,
      title: "شازده کوچولو",
      author: "آنتوان دو سنت‌اگزوپری",
      cat: 6,
      city: 3,
      condition: "good",
      status: "active",
      tone: "amber",
      desc: "با تصویرهای رنگی اصلی. مناسب هدیه.",
      duration: 21,
      value: 700_000,
    },
    {
      owner: maryam,
      title: "هنر شفاف اندیشیدن",
      author: "رولف دوبلی",
      cat: 5,
      city: 3,
      condition: "new",
      status: "active",
      tone: "moss",
      desc: "نو، فقط یک‌بار خوانده شده.",
      duration: 30,
      value: 1_800_000,
    },
    {
      owner: maryam,
      title: "کلیله و دمنه",
      author: "ابوالمعالی نصرالله منشی",
      cat: 3,
      city: 3,
      condition: "fair",
      status: "hidden",
      tone: "ink",
      desc: "بنا به گزارش کاربر، تصویر جلد با نسخهٔ ارسالی مغایرت داشت.",
      duration: 45,
      value: 1_200_000,
    },
    {
      owner: nima,
      title: "آدم‌های عصبانی‌تر هم می‌شوند",
      author: "یاسر احمدوند",
      cat: 2,
      city: 1,
      condition: "good",
      status: "active",
      tone: "amber",
      desc: "مجموعه داستان کوتاه معاصر.",
      duration: 21,
      value: 1_000_000,
    },
    {
      owner: nima,
      title: "فلسفه‌ای برای زندگی",
      author: "ویلیام اروین",
      cat: 4,
      city: 1,
      condition: "good",
      status: "active",
      tone: "olive",
      desc: " دربارهٔ رواقی‌گری؛ ترجمهٔ روان.",
      duration: 30,
      value: 1_600_000,
    },
    {
      owner: arash,
      title: "دیوان حافظ",
      author: "حافظ شیرازی",
      cat: 8,
      city: 1,
      condition: "damaged",
      status: "removed",
      tone: "ink",
      desc: "به دلیل وضعیت نامناسب از فهرست خارج شد.",
      duration: 30,
      value: 2_000_000,
    },
  ];

  const books: DbBook[] = titles.map((t, index) => {
    const bookId = id("b", index + 1);
    return {
      id: bookId,
      owner_id: t.owner,
      title: t.title,
      author: t.author,
      translator: t.translator ?? null,
      publisher: t.publisher ?? null,
      isbn: t.isbn ?? null,
      description: t.desc,
      category_id: t.cat,
      city_id: t.city,
      condition: t.condition,
      status: t.status,
      duration_days: t.duration,
      estimated_value_irr: t.value,
      images: [
        {
          id: id("img", index + 1),
          url: bookCover(t.title, t.author, t.tone),
          sort_order: 0,
        },
      ],
      created_at: ago(60 - index),
    };
  });

  const b = (n: number) => 	books[n - 1].id;

  const requests: DbRequest[] = [];
  const request = (
    n: number,
    bookNo: number,
    owner: string,
    borrower: string,
    status: RequestStatus,
    createdAt: string,
    extra: Partial<DbRequest> = {},
  ): DbRequest => {
    const req: DbRequest = {
      id: id("r", n),
      book_id: b(bookNo),
      owner_id: owner,
      borrower_id: borrower,
      status,
      created_at: createdAt,
      expires_at: new Date(new Date(createdAt).getTime() + 48 * HOUR).toISOString(),
      responded_at: null,
      loan_id: null,
      conversation_id: id("c", n),
      ...extra,
    };
    requests.push(req);
    return req;
  };

  const r1 = request(1, 8, maryam, sara, "pending", ago(0, 5));
  request(2, 1, sara, nima, "pending", ago(0, 9));
  request(3, 1, sara, maryam, "pending", ago(0, 2));
  request(4, 2, sara, maryam, "accepted", ago(22), {
    responded_at: ago(21, 20),
    loan_id: id("l", 1),
  });
  request(5, 4, sara, reza, "rejected", ago(30), { responded_at: ago(29) });
  request(6, 10, maryam, sara, "expired", ago(4));
  request(7, 9, maryam, sara, "cancelled", ago(12), { responded_at: ago(11) });
  request(8, 1, sara, reza, "pending", ago(0, 1));

  const conversations: DbConversation[] = requests.map((r) => ({
    id: r.conversation_id,
    request_id: r.id,
    loan_id: r.loan_id,
    book_id: r.book_id,
    owner_id: r.owner_id,
    borrower_id: r.borrower_id,
    created_at: r.created_at,
  }));

  const messages: DbMessage[] = [
    {
      id: id("m", 1),
      conversation_id: r1.conversation_id,
      sender_id: sara,
      body: "سلام، برای این کتاب هنوز در دسترسه؟",
      hidden: false,
      created_at: ago(0, 4),
      read_by: [sara, maryam],
    },
    {
      id: id("m", 2),
      conversation_id: r1.conversation_id,
      sender_id: maryam,
      body: "سلام سارا جان. بله، آمادهٔ تحویله. اگر بخوای فردا می‌تونیم هماهنگ کنیم.",
      hidden: false,
      created_at: ago(0, 3),
      read_by: [maryam],
    },
    {
      id: id("m", 3),
      conversation_id: requests[1].conversation_id,
      sender_id: nima,
      body: "سلام، کیمیاگر رو می‌خواستم برای دو هفته. امکانش هست؟",
      hidden: false,
      created_at: ago(0, 8),
      read_by: [nima],
    },
    {
      id: id("m", 4),
      conversation_id: requests[2].conversation_id,
      sender_id: maryam,
      body: "سلام، اگر کیمیاگر آزاده من هم متقاضی‌ام.",
      hidden: false,
      created_at: ago(0, 1),
      read_by: [maryam],
    },
    {
      id: id("m", 5),
      conversation_id: requests[3].conversation_id,
      sender_id: maryam,
      body: "کتاب رو تا آخر ماه برمی‌گردونم. ممنون از اعتمادت.",
      hidden: false,
      created_at: ago(20),
      read_by: [maryam, sara],
    },
  ];

  const payments: DbPayment[] = [
    {
      id: id("p", 1),
      loan_id: id("l", 1),
      user_id: maryam,
      amount_irr: 200_000,
      fund_share_percent: 75,
      fund_share_irr: 150_000,
      platform_share_irr: 50_000,
      status: "paid",
      track_id: "ZBL-100001",
      reference: "REF-L1",
      created_at: ago(21, 23),
      paid_at: ago(21, 22),
      failed_at: null,
    },
    {
      id: id("p", 2),
      loan_id: id("l", 2),
      user_id: sara,
      amount_irr: 200_000,
      fund_share_percent: 75,
      fund_share_irr: 150_000,
      platform_share_irr: 50_000,
      status: "paid",
      track_id: "ZBL-100002",
      reference: "REF-L2",
      created_at: ago(33, 23),
      paid_at: ago(33, 22),
      failed_at: null,
    },
    {
      id: id("p", 3),
      loan_id: id("l", 3),
      user_id: nima,
      amount_irr: 200_000,
      fund_share_percent: 75,
      fund_share_irr: 150_000,
      platform_share_irr: 50_000,
      status: "pending",
      track_id: "ZBL-100003",
      reference: null,
      created_at: ago(0, 5),
      paid_at: null,
      failed_at: null,
    },
    {
      id: id("p", 4),
      loan_id: id("l", 4),
      user_id: nima,
      amount_irr: 200_000,
      fund_share_percent: 75,
      fund_share_irr: 150_000,
      platform_share_irr: 50_000,
      status: "paid",
      track_id: "ZBL-100004",
      reference: "REF-L4",
      created_at: ago(0, 3),
      paid_at: ago(0, 2),
      failed_at: null,
    },
    {
      id: id("p", 5),
      loan_id: id("l", 5),
      user_id: sara,
      amount_irr: 200_000,
      fund_share_percent: 75,
      fund_share_irr: 150_000,
      platform_share_irr: 50_000,
      status: "paid",
      track_id: "ZBL-100005",
      reference: "REF-L5",
      created_at: ago(35, 20),
      paid_at: ago(35, 19),
      failed_at: null,
    },
    {
      id: id("p", 6),
      loan_id: id("l", 7),
      user_id: sara,
      amount_irr: 200_000,
      fund_share_percent: 75,
      fund_share_irr: 150_000,
      platform_share_irr: 50_000,
      status: "paid",
      track_id: "ZBL-100006",
      reference: "REF-L7",
      created_at: ago(11, 20),
      paid_at: ago(11, 19),
      failed_at: null,
    },
  ];

  const loans: DbLoan[] = [
    {
      id: id("l", 1),
      book_id: b(2),
      owner_id: sara,
      borrower_id: maryam,
      request_id: requests[3].id,
      status: "active",
      created_at: ago(22),
      accepted_at: ago(21, 20),
      payment_deadline_at: ago(20, 20),
      handover_at: ago(20),
      due_date: ahead(10),
      returned_at: null,
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "requested",
      renewal_requested_by: maryam,
      renewal_requested_at: ago(0, 6),
      renewal_count: 0,
      payment_id: id("p", 1),
      refund_status: "none",
      refunded_at: null,
      codes: {
        handover: { sent_at: ago(21), expires_at: ago(21), attempts: 0, locked: false, sends: 1, last_send_at: ago(21) },
        return: { ...newCode(), sent_at: ago(21), expires_at: ago(21), sends: 1, last_send_at: ago(21) },
      },
      shared_phone_ids: [maryam],
    },
    {
      id: id("l", 2),
      book_id: b(7),
      owner_id: reza,
      borrower_id: sara,
      request_id: id("r", 20),
      status: "active",
      created_at: ago(34),
      accepted_at: ago(33, 20),
      payment_deadline_at: ago(32, 20),
      handover_at: ago(33),
      due_date: ago(3),
      returned_at: null,
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 2),
      refund_status: "none",
      refunded_at: null,
      codes: { handover: newCode(), return: newCode() },
      shared_phone_ids: [reza, sara],
    },
    {
      id: id("l", 3),
      book_id: b(3),
      owner_id: sara,
      borrower_id: nima,
      request_id: id("r", 21),
      status: "awaiting_payment",
      created_at: ago(0, 5),
      accepted_at: ago(0, 5),
      payment_deadline_at: ahead(0, 19),
      handover_at: null,
      due_date: null,
      returned_at: null,
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 3),
      refund_status: "none",
      refunded_at: null,
      codes: { handover: newCode(), return: newCode() },
      shared_phone_ids: [],
    },
    {
      id: id("l", 4),
      book_id: b(5),
      owner_id: reza,
      borrower_id: nima,
      request_id: id("r", 22),
      status: "awaiting_handover",
      created_at: ago(0, 4),
      accepted_at: ago(0, 4),
      payment_deadline_at: ahead(0, 20),
      handover_at: null,
      due_date: null,
      returned_at: null,
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 4),
      refund_status: "none",
      refunded_at: null,
      codes: {
        handover: {
          sent_at: ago(0, 2),
          expires_at: ahead(0, 0).replace(/\d+/, (v) => v),
          attempts: 0,
          locked: false,
          sends: 1,
          last_send_at: ago(0, 2),
        },
        return: newCode(),
      },
      shared_phone_ids: [],
    },
    {
      id: id("l", 5),
      book_id: b(8),
      owner_id: maryam,
      borrower_id: sara,
      request_id: id("r", 23),
      status: "completed",
      created_at: ago(40),
      accepted_at: ago(39, 20),
      payment_deadline_at: ago(38, 20),
      handover_at: ago(38),
      due_date: ago(8),
      returned_at: ago(5),
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 5),
      refund_status: "none",
      refunded_at: null,
      codes: { handover: newCode(), return: newCode() },
      shared_phone_ids: [],
    },
    {
      id: id("l", 6),
      book_id: b(10),
      owner_id: maryam,
      borrower_id: nima,
      request_id: id("r", 24),
      status: "completed",
      created_at: ago(70),
      accepted_at: ago(69, 20),
      payment_deadline_at: ago(68, 20),
      handover_at: ago(68),
      due_date: ago(38),
      returned_at: ago(38),
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 7),
      refund_status: "none",
      refunded_at: null,
      codes: { handover: newCode(), return: newCode() },
      shared_phone_ids: [],
    },
    {
      id: id("l", 7),
      book_id: b(9),
      owner_id: maryam,
      borrower_id: sara,
      request_id: requests[6].id,
      status: "cancelled",
      created_at: ago(12),
      accepted_at: ago(11, 20),
      payment_deadline_at: ago(10, 20),
      handover_at: null,
      due_date: null,
      returned_at: null,
      cancelled_at: ago(11),
      cancel_reason: "برنامهٔ سفر پیش‌بینی‌نشده",
      cancelled_by: sara,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 6),
      refund_status: "refunded",
      refunded_at: ago(11),
      codes: { handover: newCode(), return: newCode() },
      shared_phone_ids: [],
    },
    {
      id: id("l", 8),
      book_id: b(12),
      owner_id: nima,
      borrower_id: sara,
      request_id: id("r", 25),
      status: "expired",
      created_at: ago(8),
      accepted_at: ago(7, 20),
      payment_deadline_at: ago(6, 20),
      handover_at: null,
      due_date: null,
      returned_at: null,
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 8),
      refund_status: "none",
      refunded_at: null,
      codes: { handover: newCode(), return: newCode() },
      shared_phone_ids: [],
    },
    {
      id: id("l", 9),
      book_id: b(6),
      owner_id: reza,
      borrower_id: sara,
      request_id: id("r", 26),
      status: "completed",
      created_at: ago(125),
      accepted_at: ago(124, 20),
      payment_deadline_at: ago(123, 20),
      handover_at: ago(123),
      due_date: ago(93),
      returned_at: ago(95),
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 9),
      refund_status: "none",
      refunded_at: null,
      codes: { handover: newCode(), return: newCode() },
      shared_phone_ids: [],
    },
    {
      id: id("l", 10),
      book_id: b(1),
      owner_id: sara,
      borrower_id: reza,
      request_id: id("r", 27),
      status: "completed",
      created_at: ago(110),
      accepted_at: ago(109, 20),
      payment_deadline_at: ago(108, 20),
      handover_at: ago(108),
      due_date: ago(78),
      returned_at: ago(80),
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 10),
      refund_status: "none",
      refunded_at: null,
      codes: { handover: newCode(), return: newCode() },
      shared_phone_ids: [],
    },
    {
      id: id("l", 11),
      book_id: b(9),
      owner_id: maryam,
      borrower_id: sara,
      request_id: id("r", 28),
      status: "completed",
      created_at: ago(95),
      accepted_at: ago(94, 20),
      payment_deadline_at: ago(93, 20),
      handover_at: ago(93),
      due_date: ago(72),
      returned_at: ago(73),
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 11),
      refund_status: "none",
      refunded_at: null,
      codes: { handover: newCode(), return: newCode() },
      shared_phone_ids: [],
    },
    {
      id: id("l", 12),
      book_id: b(13),
      owner_id: nima,
      borrower_id: sara,
      request_id: id("r", 29),
      status: "completed",
      created_at: ago(82),
      accepted_at: ago(81, 20),
      payment_deadline_at: ago(80, 20),
      handover_at: ago(80),
      due_date: ago(50),
      returned_at: ago(52),
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 12),
      refund_status: "none",
      refunded_at: null,
      codes: { handover: newCode(), return: newCode() },
      shared_phone_ids: [],
    },
    {
      id: id("l", 13),
      book_id: b(2),
      owner_id: sara,
      borrower_id: maryam,
      request_id: id("r", 30),
      status: "completed",
      created_at: ago(70),
      accepted_at: ago(69, 20),
      payment_deadline_at: ago(68, 20),
      handover_at: ago(68),
      due_date: ago(38),
      returned_at: ago(39),
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 13),
      refund_status: "none",
      refunded_at: null,
      codes: { handover: newCode(), return: newCode() },
      shared_phone_ids: [],
    },
    {
      id: id("l", 14),
      book_id: b(10),
      owner_id: maryam,
      borrower_id: nima,
      request_id: id("r", 31),
      status: "completed",
      created_at: ago(65),
      accepted_at: ago(64, 20),
      payment_deadline_at: ago(63, 20),
      handover_at: ago(63),
      due_date: ago(33),
      returned_at: ago(34),
      cancelled_at: null,
      cancel_reason: null,
      cancelled_by: null,
      renewal_status: "none",
      renewal_requested_by: null,
      renewal_requested_at: null,
      renewal_count: 0,
      payment_id: id("p", 14),
      refund_status: "none",
      refunded_at: null,
      codes: { handover: newCode(), return: newCode() },
      shared_phone_ids: [],
    },
  ];

  // Fix the handover code expiry for the seeded awaiting-handover loan (10 minutes).
  loans[3].codes.handover.expires_at = ahead(0, 0.16);

  const ratings: DbRating[] = [
    {
      id: id("rt", 1),
      loan_id: id("l", 5),
      rater_id: maryam,
      ratee_id: sara,
      stars: 5,
      comment: "کتاب سالم و سر وقت برگشت. خیلی خوش‌برخورد.",
      created_at: ago(4),
      hidden: false,
    },
    {
      id: id("rt", 2),
      loan_id: id("l", 6),
      rater_id: maryam,
      ratee_id: nima,
      stars: 4,
      comment: "همه‌چیز خوب بود، فقط یک روز دیرتر تحویل داد.",
      created_at: ago(37),
      hidden: false,
    },
    {
      id: id("rt", 3),
      loan_id: id("l", 6),
      rater_id: nima,
      ratee_id: maryam,
      stars: 5,
      comment: null,
      created_at: ago(37),
      hidden: false,
    },
    {
      id: id("rt", 4),
      loan_id: id("l", 11),
      rater_id: sara,
      ratee_id: maryam,
      stars: 5,
      comment: "از امانت‌های قبلی هم راضی بودم.",
      created_at: ago(72),
      hidden: false,
    },
    {
      id: id("rt", 5),
      loan_id: id("l", 9),
      rater_id: reza,
      ratee_id: sara,
      stars: 4,
      comment: "پیگیری خوب، کمی تأخیر در هماهنگی.",
      created_at: ago(94),
      hidden: false,
    },
    {
      id: id("rt", 6),
      loan_id: id("l", 10),
      rater_id: sara,
      ratee_id: reza,
      stars: 4,
      comment: "کتاب سالم برگشت و هماهنگی تحویل خوب بود.",
      created_at: ago(79),
      hidden: false,
    },
    {
      id: id("rt", 7),
      loan_id: id("l", 13),
      rater_id: maryam,
      ratee_id: sara,
      stars: 5,
      comment: null,
      created_at: ago(38),
      hidden: false,
    },
  ];

  const paymentsAll = [
    ...payments,
    {
      id: id("p", 7),
      loan_id: id("l", 6),
      user_id: nima,
      amount_irr: 200_000,
      fund_share_percent: 75,
      fund_share_irr: 150_000,
      platform_share_irr: 50_000,
      status: "paid" as PaymentStatus,
      track_id: "ZBL-100007",
      reference: "REF-L6",
      created_at: ago(68, 23),
      paid_at: ago(68, 22),
      failed_at: null,
    },
    {
      id: id("p", 8),
      loan_id: id("l", 8),
      user_id: sara,
      amount_irr: 200_000,
      fund_share_percent: 75,
      fund_share_irr: 150_000,
      platform_share_irr: 50_000,
      status: "failed" as PaymentStatus,
      track_id: "ZBL-100008",
      reference: null,
      created_at: ago(7, 20),
      paid_at: null,
      failed_at: ago(7, 19),
    },
    ...[
      { n: 9, loan: 9, user: sara, days: 125 },
      { n: 10, loan: 10, user: reza, days: 110 },
      { n: 11, loan: 11, user: sara, days: 95 },
      { n: 12, loan: 12, user: sara, days: 82 },
      { n: 13, loan: 13, user: maryam, days: 70 },
      { n: 14, loan: 14, user: nima, days: 65 },
    ].map((p) => ({
      id: id("p", p.n),
      loan_id: id("l", p.loan),
      user_id: p.user,
      amount_irr: 200_000,
      fund_share_percent: 75,
      fund_share_irr: 150_000,
      platform_share_irr: 50_000,
      status: "paid" as PaymentStatus,
      track_id: `ZBL-1000${p.n}`,
      reference: `REF-L${p.loan}`,
      created_at: ago(p.days, 23),
      paid_at: ago(p.days, 22),
      failed_at: null,
    })),
  ];

  const ledger: DbLedgerEntry[] = [
    {
      id: id("fl", 1),
      ledger: "fund",
      type: "contribution_in",
      amount_irr: 150_000,
      reference: "ZBL-100001",
      note: "سهم صندوق از هزینهٔ مشارکت",
      actor: "system",
      created_at: ago(21, 22),
    },
    {
      id: id("pl", 1),
      ledger: "platform",
      type: "commission_in",
      amount_irr: 50_000,
      reference: "ZBL-100001",
      note: "سهم پلتفرم از هزینهٔ مشارکت",
      actor: "system",
      created_at: ago(21, 22),
    },
    {
      id: id("fl", 2),
      ledger: "fund",
      type: "refund_reversal",
      amount_irr: -150_000,
      reference: "ZBL-100006",
      note: "برگشت هزینهٔ مشارکت پس از لغو پیش از تحویل",
      actor: "system",
      created_at: ago(11),
    },
    {
      id: id("pl", 2),
      ledger: "platform",
      type: "refund_reversal",
      amount_irr: -50_000,
      reference: "ZBL-100006",
      note: "برگشت سهم پلتفرم پس از لغو پیش از تحویل",
      actor: "system",
      created_at: ago(11),
    },
    {
      id: id("fl", 3),
      ledger: "fund",
      type: "contribution_in",
      amount_irr: 150_000,
      reference: "ZBL-100002",
      note: "سهم صندوق از هزینهٔ مشارکت",
      actor: "system",
      created_at: ago(33, 22),
    },
    {
      id: id("pl", 3),
      ledger: "platform",
      type: "commission_in",
      amount_irr: 50_000,
      reference: "ZBL-100002",
      note: "سهم پلتفرم از هزینهٔ مشارکت",
      actor: "system",
      created_at: ago(33, 22),
    },
    {
      id: id("fl", 4),
      ledger: "fund",
      type: "contribution_in",
      amount_irr: 150_000,
      reference: "ZBL-100005",
      note: "سهم صندوق از هزینهٔ مشارکت",
      actor: "system",
      created_at: ago(35, 19),
    },
    {
      id: id("pl", 4),
      ledger: "platform",
      type: "commission_in",
      amount_irr: 50_000,
      reference: "ZBL-100005",
      note: "سهم پلتفرم از هزینهٔ مشارکت",
      actor: "system",
      created_at: ago(35, 19),
    },
    {
      id: id("fl", 5),
      ledger: "fund",
      type: "contribution_in",
      amount_irr: 150_000,
      reference: "ZBL-100004",
      note: "سهم صندوق از هزینهٔ مشارکت",
      actor: "system",
      created_at: ago(0, 2),
    },
    {
      id: id("pl", 5),
      ledger: "platform",
      type: "commission_in",
      amount_irr: 50_000,
      reference: "ZBL-100004",
      note: "سهم پلتفرم از هزینهٔ مشارکت",
      actor: "system",
      created_at: ago(0, 2),
    },
    {
      id: id("fl", 6),
      ledger: "fund",
      type: "contribution_in",
      amount_irr: 150_000,
      reference: "ZBL-100007",
      note: "سهم صندوق از هزینهٔ مشارکت",
      actor: "system",
      created_at: ago(68, 22),
    },
    {
      id: id("pl", 6),
      ledger: "platform",
      type: "commission_in",
      amount_irr: 50_000,
      reference: "ZBL-100007",
      note: "سهم پلتفرم از هزینهٔ مشارکت",
      actor: "system",
      created_at: ago(68, 22),
    },
  ];

  const disputes: DbDispute[] = [
    {
      id: id("d", 1),
      loan_id: id("l", 5),
      opened_by: maryam,
      type: "damage",
      description:
        "جلد کتاب در بازگشت از گوشهٔ پایین آسیب دیده و چند صفحهٔ آخر چین خورده است. عکس‌ها پیوست شد.",
      status: "under_review",
      created_at: ago(4),
      updated_at: ago(3),
      claimed_by: reviewer,
      decided_at: null,
      decision_outcome: null,
      decision_note: null,
      compensation_amount_irr: null,
    },
    {
      id: id("d", 2),
      loan_id: id("l", 2),
      opened_by: reza,
      type: "other",
      description: "کتاب سه روز است که بازنگشته و پاسخ پیام‌ها هم دیر داده می‌شود.",
      status: "open",
      created_at: ago(1),
      updated_at: ago(1),
      claimed_by: null,
      decided_at: null,
      decision_outcome: null,
      decision_note: null,
      compensation_amount_irr: null,
    },
    {
      id: id("d", 3),
      loan_id: id("l", 6),
      opened_by: nima,
      type: "other",
      description: "اختلاف دربارهٔ زمان تحویل که با هماهنگی حل شد.",
      status: "closed",
      created_at: ago(45),
      updated_at: ago(42),
      claimed_by: reviewer,
      decided_at: ago(42),
      decision_outcome: "no_action",
      decision_note: "طرفین خارج از سامانه به توافق رسیدند؛ پرونده بسته شد.",
      compensation_amount_irr: null,
    },
  ];

  const evidence: DbEvidence[] = [
    {
      id: id("ev", 1),
      dispute_id: id("d", 1),
      url: "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="#EFE9DB"/><rect x="140" y="60" width="200" height="240" fill="#D9CFBA" stroke="#4F6146" stroke-width="3"/><path d="M150 270 L210 200 L250 240 L300 170 L330 280" stroke="#B4443A" stroke-width="6" fill="none"/><text x="240" y="330" text-anchor="middle" font-family="Tahoma" font-size="14" fill="#6B7059">نمونهٔ مدرک (محیط آزمایشی)</text></svg>`,
        ),
      created_at: ago(4),
    },
  ];

  const disputeEvents: DbDisputeEvent[] = [
    {
      id: id("de", 1),
      dispute_id: id("d", 1),
      title: "اختلاف ثبت شد",
      created_at: ago(4),
    },
    {
      id: id("de", 2),
      dispute_id: id("d", 1),
      title: "پرونده به کارشناس اختلاف ارجاع شد",
      created_at: ago(3),
    },
    {
      id: id("de", 3),
      dispute_id: id("d", 2),
      title: "اختلاف ثبت شد",
      created_at: ago(1),
    },
    {
      id: id("de", 4),
      dispute_id: id("d", 3),
      title: "پرونده بسته شد: بدون اقدام",
      created_at: ago(42),
    },
  ];

  const notifications: DbNotification[] = [
    {
      id: id("n", 1),
      user_id: sara,
      type: "request",
      title: "درخواست تازه برای کیمیاگر",
      body: "نیما رستمی برای کتاب «کیمیاگر» درخواست امانت ثبت کرده است.",
      target: "/requests/" + id("r", 2),
      read: false,
      created_at: ago(0, 9),
    },
    {
      id: id("n", 2),
      user_id: sara,
      type: "renewal",
      title: "درخواست تمدید",
      body: "مریم احمدی برای امانت «سووشون» درخواست تمدید ۱۵ روزه داده است.",
      target: "/loans/" + id("l", 1),
      read: false,
      created_at: ago(0, 6),
    },
    {
      id: id("n", 3),
      user_id: sara,
      type: "return",
      title: "امانت شما ۳ روز از موعد گذشته",
      body: "کتاب «جهان چگونه کار می‌کند» هنوز بازنگشته است. لطفاً با صاحب کتاب هماهنگ کنید.",
      target: "/loans/" + id("l", 2),
      read: false,
      created_at: ago(3),
    },
    {
      id: id("n", 4),
      user_id: sara,
      type: "rating",
      title: "امتیازدهی به مریم احمدی",
      body: "امانت «صد سال تنهایی» پایان یافت. تا ۳۰ روز می‌توانید امتیاز بدهید.",
      target: "/loans/" + id("l", 5),
      read: true,
      created_at: ago(5),
    },
    {
      id: id("n", 5),
      user_id: sara,
      type: "dispute",
      title: "پروندهٔ اختلاف در حال بررسی است",
      body: "اختلاف مربوط به امانت «صد سال تنهایی» توسط کارشناس بررسی می‌شود.",
      target: "/disputes/" + id("d", 1),
      read: true,
      created_at: ago(3),
    },
    {
      id: id("n", 6),
      user_id: nima,
      type: "payment",
      title: "مهلت پرداخت",
      body: "برای امانت «تاریخ ایران باستان» تا ۱۹ ساعت دیگر پرداخت کنید.",
      target: "/loans/" + id("l", 3),
      read: false,
      created_at: ago(0, 5),
    },
    {
      id: id("n", 7),
      user_id: maryam,
      type: "payment",
      title: "پرداخت با موفقیت انجام شد",
      body: "امانت «بوف کور» آمادهٔ تحویل است.",
      target: "/loans/" + id("l", 4),
      read: true,
      created_at: ago(0, 2),
    },
  ];

  const sms: DbSmsLog[] = [
    {
      id: id("s", 1),
      type: "otp",
      status: "sent",
      phone: "09121234567",
      provider_ref: "MP-48122",
      error_category: null,
      created_at: ago(0, 7),
    },
    {
      id: id("s", 2),
      type: "handover",
      status: "sent",
      phone: "09123334455",
      provider_ref: "MP-48123",
      error_category: null,
      created_at: ago(0, 2),
    },
    {
      id: id("s", 3),
      type: "otp",
      status: "failed",
      phone: "09121112222",
      provider_ref: "—",
      error_category: "provider_timeout",
      created_at: ago(1, 4),
    },
  ];

  const audit: DbAudit[] = [
    {
      id: id("a", 1),
      admin_id: admin,
      actor_name: "مدیر سامانه",
      action: "book_hide",
      target: id("b", 11),
      before: "active",
      after: "hidden",
      request_id: "req-demo-101",
      created_at: ago(2),
    },
    {
      id: id("a", 2),
      admin_id: support,
      actor_name: "پشتیبانی",
      action: "user_suspend",
      target: arash,
      before: "active",
      after: "suspended",
      request_id: "req-demo-102",
      created_at: ago(9),
    },
    {
      id: id("a", 3),
      admin_id: reviewer,
      actor_name: "کارشناس اختلاف",
      action: "dispute_claim",
      target: id("d", 1),
      before: "open",
      after: "under_review",
      request_id: "req-demo-103",
      created_at: ago(3),
    },
  ];

  const settings: SettingsValues = {
    participation_amount_irr: 200_000,
    fund_share_percent: 75,
    compensation_cap_irr: 50_000_000,
    payment_deadline_hours: 24,
    request_expiry_hours: 48,
    active_loans_limit: 2,
    renewal_days: 15,
    renewal_max_count: 1,
    dispute_window_days: 7,
    rating_window_days: 30,
    max_book_images: 3,
    max_active_listings: 20,
  };

  return {
    seededAt: Date.now(),
    seq: 1000,
    cities,
    categories,
    users,
    admins,
    books,
    requests,
    loans,
    payments: paymentsAll,
    loanEvents: [
      {
        id: id("le", 1),
        loan_id: id("l", 1),
        type: "request_accepted",
        title: "درخواست پذیرفته شد",
        actor_id: sara,
        created_at: ago(21, 20),
      },
      {
        id: id("le", 2),
        loan_id: id("l", 1),
        type: "payment_succeeded",
        title: "هزینهٔ مشارکت پرداخت شد",
        actor_id: maryam,
        created_at: ago(21, 22),
      },
      {
        id: id("le", 3),
        loan_id: id("l", 1),
        type: "handover_confirmed",
        title: "تحویل کتاب تأیید شد",
        actor_id: sara,
        created_at: ago(20),
      },
      {
        id: id("le", 4),
        loan_id: id("l", 1),
        type: "renewal_requested",
        title: "تمدید ۱۵ روزه درخواست شد",
        actor_id: maryam,
        created_at: ago(0, 6),
      },
      {
        id: id("le", 5),
        loan_id: id("l", 2),
        type: "request_accepted",
        title: "درخواست پذیرفته شد",
        actor_id: reza,
        created_at: ago(33, 20),
      },
      {
        id: id("le", 6),
        loan_id: id("l", 2),
        type: "payment_succeeded",
        title: "هزینهٔ مشارکت پرداخت شد",
        actor_id: sara,
        created_at: ago(33, 22),
      },
      {
        id: id("le", 7),
        loan_id: id("l", 2),
        type: "handover_confirmed",
        title: "تحویل کتاب تأیید شد",
        actor_id: reza,
        created_at: ago(33),
      },
      {
        id: id("le", 8),
        loan_id: id("l", 2),
        type: "overdue",
        title: "امانت از موعد گذشته است",
        actor_id: null,
        created_at: ago(3),
      },
      {
        id: id("le", 9),
        loan_id: id("l", 3),
        type: "request_accepted",
        title: "درخواست پذیرفته شد",
        actor_id: sara,
        created_at: ago(0, 5),
      },
      {
        id: id("le", 10),
        loan_id: id("l", 4),
        type: "payment_succeeded",
        title: "هزینهٔ مشارکت پرداخت شد",
        actor_id: nima,
        created_at: ago(0, 2),
      },
      {
        id: id("le", 11),
        loan_id: id("l", 4),
        type: "handover_code_sent",
        title: "کد تحویل برای امانت‌گیرنده پیامک شد",
        actor_id: reza,
        created_at: ago(0, 2),
      },
      {
        id: id("le", 12),
        loan_id: id("l", 5),
        type: "completed",
        title: "بازگشت کتاب تأیید و امانت تکمیل شد",
        actor_id: sara,
        created_at: ago(5),
      },
      {
        id: id("le", 13),
        loan_id: id("l", 7),
        type: "cancelled",
        title: "امانت توسط امانت‌گیرنده لغو شد",
        actor_id: sara,
        created_at: ago(11),
      },
      {
        id: id("le", 14),
        loan_id: id("l", 7),
        type: "refunded",
        title: "هزینهٔ مشارکت بازپرداخت شد",
        actor_id: null,
        created_at: ago(11),
      },
    ],
    conversations,
    messages,
    notifications,
    disputes,
    evidence,
    disputeEvents,
    ratings,
    settings,
    ledger,
    audit,
    sms,
    otp: [],
    sessions: [],
    adminSessions: [],
    reports: [],
  };
}

const globalStore = globalThis as unknown as { __bssDb?: Db };

export function getDb(): Db {
  if (!globalStore.__bssDb) {
    globalStore.__bssDb = seedDb();
  }
  return globalStore.__bssDb;
}

export function resetDb(): Db {
  globalStore.__bssDb = seedDb();
  return globalStore.__bssDb;
}
