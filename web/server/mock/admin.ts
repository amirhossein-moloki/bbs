import { AppError } from "@/lib/errors";
import type {
  AdminAccount,
  AdminDashboard,
  AdminDisputeDetail,
  AdminDisputeRow,
  AdminLoanDetail,
  AdminLoanRow,
  AdminRole,
  AdminUserDetail,
  AdminUserRow,
  AuditEntry,
  BookCondition,
  BookDetail,
  BookStatus,
  LedgerEntry,
  LoanStatus,
  Paginated,
  SettingsValues,
  SmsLogEntry,
} from "@/lib/types";
import { newId, type Db, type DbAdmin, type DbDispute, type DbLoan, type DbUser } from "./db";
import { normalizePhone, revokeAllAdminSessions, revokeAllUserSessions } from "./auth";
import {
  addEvent,
  addNotification,
  coverOf,
  db,
  findBook,
  findLoan,
  findUser,
  maskPhone,
  nowIso,
  paginate,
  runJobs,
  toBookDetail,
} from "./shared";
import { toLoanDetail } from "./lending";

export type AdminCapability =
  | "users"
  | "admins"
  | "books"
  | "loans"
  | "force_cancel"
  | "disputes"
  | "claim_dispute"
  | "decide_dispute"
  | "payout"
  | "settings"
  | "fund_ledger"
  | "platform_ledger"
  | "audit"
  | "sms";

const CAPABILITIES: Record<DbAdmin["role"], AdminCapability[]> = {
  admin: [
    "users",
    "admins",
    "books",
    "loans",
    "force_cancel",
    "disputes",
    "claim_dispute",
    "decide_dispute",
    "payout",
    "settings",
    "fund_ledger",
    "platform_ledger",
    "audit",
    "sms",
  ],
  support: ["users", "books", "loans", "force_cancel", "disputes", "sms"],
  dispute_reviewer: ["loans", "disputes", "claim_dispute", "decide_dispute", "fund_ledger"],
};

export function can(admin: DbAdmin, capability: AdminCapability): boolean {
  return CAPABILITIES[admin.role].includes(capability);
}

export function capabilitiesOf(admin: DbAdmin): AdminCapability[] {
  return [...CAPABILITIES[admin.role]];
}

export function requireCapability(admin: DbAdmin, capability: AdminCapability): void {
  if (!can(admin, capability)) throw new AppError("AUTHZ_001");
}

function audit(
  store: Db,
  admin: DbAdmin,
  action: string,
  target: string,
  before: string | null,
  after: string | null,
): void {
  store.audit.unshift({
    id: newId("a"),
    admin_id: admin.id,
    actor_name: admin.name,
    action,
    target,
    before,
    after,
    request_id: newId("req"),
    created_at: nowIso(),
  });
}

function adminUserRow(store: Db, user: DbUser): AdminUserRow {
  const adminAccount = store.admins.find((a) => a.phone === user.phone);
  return {
    id: user.id,
    display_name: user.display_name || "بدون نام",
    phone_masked: maskPhone(user.phone),
    city: store.cities.find((c) => c.id === user.city_id) ?? store.cities[0],
    status: user.status,
    joined_at: user.joined_at,
    loans_count: store.loans.filter(
      (l) => l.owner_id === user.id || l.borrower_id === user.id,
    ).length,
    admin_account: adminAccount
      ? {
          id: adminAccount.id,
          name: adminAccount.name,
          role: adminAccount.role,
          is_active: adminAccount.is_active !== false,
        }
      : null,
  };
}

export function getAdminMe(admin: DbAdmin): DbAdmin {
  return admin;
}

const VALID_ADMIN_ROLES: readonly AdminRole[] = ["admin", "support", "dispute_reviewer"];

function toAdminAccount(record: DbAdmin, currentAdminId: string): AdminAccount {
  return {
    id: record.id,
    name: record.name,
    phone_masked: maskPhone(record.phone),
    role: record.role,
    is_active: record.is_active !== false,
    is_self: record.id === currentAdminId,
    created_at: record.created_at ?? nowIso(),
  };
}

function isValidAdminRole(role: string): role is AdminRole {
  return VALID_ADMIN_ROLES.includes(role as AdminRole);
}

/** Lists admin accounts in mock store for `/admin/admins`. */
export function listAdminAccounts(
  admin: DbAdmin,
  query: { q?: string; role?: string; is_active?: string; page?: number; limit?: number },
): Paginated<AdminAccount> {
  requireCapability(admin, "admins");
  const store = db();
  const q = (query.q ?? "").trim().toLowerCase();
  const digits = q.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
  const items = store.admins
    .filter((a) => !query.role || query.role === "all" || a.role === query.role)
    .filter((a) => {
      if (!query.is_active || query.is_active === "all") return true;
      const active = a.is_active !== false;
      return query.is_active === "true" ? active : !active;
    })
    .filter(
      (a) =>
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.phone.includes(digits) ||
        a.id.toLowerCase().includes(q),
    )
    .sort(
      (a, b) =>
        new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime(),
    )
    .map((a) => toAdminAccount(a, admin.id));
  return paginate(items, query.page ?? 1, query.limit ?? 20);
}

/** Creates an admin account by phone or promoted member ID in mock store. */
export function createAdminAccount(
  admin: DbAdmin,
  input: { user_id?: string; phone?: string; name: string; role: string; reason?: string },
): AdminAccount {
  requireCapability(admin, "admins");
  const store = db();
  const trimmedName = input.name.trim();
  if (trimmedName.length < 2 || trimmedName.length > 60) {
    throw new AppError("VALIDATION_001", { field: "name" });
  }
  if (!isValidAdminRole(input.role)) {
    throw new AppError("VALIDATION_001", { field: "role" });
  }
  let phone: string;
  if (input.user_id) {
    const user = findUser(store, input.user_id);
    if (user.status === "suspended" || user.status === "deactivated") {
      throw new AppError("CONFLICT_001");
    }
    phone = user.phone;
  } else {
    phone = normalizePhone(input.phone ?? "");
  }
  if (store.admins.some((a) => a.phone === phone)) {
    throw new AppError("CONFLICT_001");
  }
  const created: DbAdmin = {
    id: newId("adm"),
    name: trimmedName,
    phone,
    role: input.role,
    is_active: true,
    created_at: nowIso(),
  };
  store.admins.push(created);
  audit(store, admin, "admin_create", created.id, null, `${created.role}:true`);
  return toAdminAccount(created, admin.id);
}

/** Updates an admin account's name, role, or activation state with safety guards. */
export function updateAdminAccount(
  admin: DbAdmin,
  targetId: string,
  input: { name?: string; role?: string; is_active?: boolean; reason?: string },
): AdminAccount {
  requireCapability(admin, "admins");
  const store = db();
  const target = store.admins.find((a) => a.id === targetId);
  if (!target) throw new AppError("NOT_FOUND_001");

  const nextName = input.name !== undefined ? input.name.trim() : target.name;
  if (nextName.length < 2 || nextName.length > 60) {
    throw new AppError("VALIDATION_001", { field: "name" });
  }
  const nextRole = input.role ?? target.role;
  if (!isValidAdminRole(nextRole)) {
    throw new AppError("VALIDATION_001", { field: "role" });
  }
  const prevActive = target.is_active !== false;
  const nextActive = input.is_active !== undefined ? input.is_active : prevActive;

  if (target.id === admin.id && (!nextActive || nextRole !== target.role)) {
    throw new AppError("CONFLICT_001");
  }
  const wasRootAdmin = target.role === "admin" && prevActive;
  const staysRootAdmin = nextRole === "admin" && nextActive;
  if (wasRootAdmin && !staysRootAdmin) {
    const otherActiveAdmins = store.admins.some(
      (a) => a.id !== target.id && a.role === "admin" && a.is_active !== false,
    );
    if (!otherActiveAdmins) throw new AppError("CONFLICT_001");
  }

  const before = `${target.role}:${prevActive}`;
  target.name = nextName;
  target.role = nextRole;
  target.is_active = nextActive;
  if (nextRole !== before.split(":")[0] || !nextActive) {
    revokeAllAdminSessions(target.id);
  }
  audit(store, admin, "admin_update", target.id, before, `${target.role}:${nextActive}`);
  return toAdminAccount(target, admin.id);
}

export function getDashboard(admin: DbAdmin): AdminDashboard {
  const store = db();
  runJobs(store);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const loansByStatus = {
    awaiting_payment: 0,
    awaiting_handover: 0,
    active: 0,
    completed: 0,
    cancelled: 0,
    expired: 0,
  } as Record<LoanStatus, number>;
  for (const loan of store.loans) loansByStatus[loan.status] += 1;
  const finance = admin.role === "admin";
  const fundBalance = store.ledger
    .filter((l) => l.ledger === "fund")
    .reduce((sum, l) => sum + l.amount_irr, 0);
  const platformBalance = store.ledger
    .filter((l) => l.ledger === "platform")
    .reduce((sum, l) => sum + l.amount_irr, 0);
  return {
    users: store.users.length,
    active_listings: store.books.filter((b) => b.status === "active").length,
    requests_today: store.requests.filter((r) => new Date(r.created_at) >= today).length,
    loans_by_status: loansByStatus,
    payments_today: store.payments.filter(
      (p) => p.status === "paid" && p.paid_at && new Date(p.paid_at) >= today,
    ).length,
    refunds_pending: store.loans.filter((l) => l.refund_status === "processing").length,
    disputes_open: store.disputes.filter(
      (d) => d.status === "open" || d.status === "under_review",
    ).length,
    fund_balance_irr: finance ? fundBalance : null,
    platform_balance_irr: finance ? platformBalance : null,
  };
}

export function listUsers(
  admin: DbAdmin,
  query: { q?: string; status?: string; page?: number; limit?: number },
): { data: AdminUserRow[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  requireCapability(admin, "users");
  const store = db();
  const q = (query.q ?? "").trim().toLowerCase();
  const digits = q.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
  const users = store.users
    .filter((u) => !query.status || query.status === "all" || u.status === query.status)
    .filter(
      (u) =>
        !q ||
        u.display_name.toLowerCase().includes(q) ||
        u.phone.includes(digits) ||
        u.id.toLowerCase().includes(q),
    )
    .sort((a, b) => new Date(b.joined_at).getTime() - new Date(a.joined_at).getTime())
    .map((u) => adminUserRow(store, u));
  return paginate(users, query.page ?? 1, query.limit ?? 20);
}

export function getUserDetail(admin: DbAdmin, userId: string): AdminUserDetail {
  requireCapability(admin, "users");
  const store = db();
  const user = findUser(store, userId);
  const row = adminUserRow(store, user);
  const ratings = store.ratings.filter((r) => r.ratee_id === user.id && !r.hidden);
  const total = ratings.reduce((sum, r) => sum + r.stars, 0);
  const completed = store.loans.filter(
    (l) => (l.owner_id === user.id || l.borrower_id === user.id) && l.status === "completed",
  );
  return {
    ...row,
    phone: user.phone,
    bio: user.bio,
    stats: {
      completed_loans: completed.length,
      on_time_returns: completed.filter(
        (l) => l.returned_at && l.due_date && new Date(l.returned_at) <= new Date(l.due_date),
      ).length,
      late_returns: completed.filter(
        (l) => l.returned_at && l.due_date && new Date(l.returned_at) > new Date(l.due_date),
      ).length,
      damages: 0,
      lost: 0,
      avg_rating: ratings.length ? Math.round((total / ratings.length) * 10) / 10 : null,
      rating_count: ratings.length,
    },
    loans: store.loans
      .filter((l) => l.owner_id === user.id || l.borrower_id === user.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 10)
      .map((l) => ({
        id: l.id,
        status: l.status,
        book_title: findBook(store, l.book_id).title,
        created_at: l.created_at,
      })),
    disputes: store.disputes
      .filter((d) => {
        const loan = store.loans.find((l) => l.id === d.loan_id);
        return loan && (loan.owner_id === user.id || loan.borrower_id === user.id);
      })
      .map((d) => ({
        id: d.id,
        status: d.status,
        type: d.type,
        created_at: d.created_at,
      })),
  };
}

export function setUserSuspended(
  admin: DbAdmin,
  userId: string,
  suspended: boolean,
  reason: string,
): AdminUserRow {
  requireCapability(admin, "users");
  const store = db();
  const user = findUser(store, userId);
  if (reason.trim().length < 5 || reason.length > 300) {
    throw new AppError("VALIDATION_001", { field: "reason" });
  }
  const before = user.status;
  if (suspended) {
    user.status = "suspended";
    revokeAllUserSessions(user.id, "admin_suspend");
  } else {
    user.status = "active";
  }
  audit(store, admin, suspended ? "user_suspend" : "user_unsuspend", user.id, before, user.status);
  return adminUserRow(store, user);
}

export function listAdminBooks(
  admin: DbAdmin,
  query: { q?: string; status?: string; owner_id?: string; page?: number; limit?: number },
): {
  data: { id: string; title: string; author: string; owner_name: string; owner_id: string; city: { id: number; name_fa: string }; condition: BookCondition; status: BookStatus; created_at: string }[];
  meta: { page: number; limit: number; total: number; has_next: boolean };
} {
  requireCapability(admin, "books");
  const store = db();
  const q = (query.q ?? "").trim().toLowerCase();
  const rows = store.books
    .filter((b) => (query.status && query.status !== "all" ? b.status === query.status : true))
    .filter((b) => (query.owner_id ? b.owner_id === query.owner_id : true))
    .filter((b) => !q || `${b.title} ${b.author}`.toLowerCase().includes(q))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((b) => ({
      id: b.id,
      title: b.title,
      author: b.author,
      owner_name: findUser(store, b.owner_id).display_name,
      owner_id: b.owner_id,
      city: store.cities.find((c) => c.id === b.city_id) ?? store.cities[0],
      condition: b.condition,
      status: b.status,
      created_at: b.created_at,
    }));
  return paginate(rows, query.page ?? 1, query.limit ?? 20);
}

export function getAdminBook(admin: DbAdmin, bookId: string): BookDetail & { owner_phone: string } {
  requireCapability(admin, "books");
  const store = db();
  const book = findBook(store, bookId);
  return {
    ...toBookDetail(store, book, book.owner_id),
    owner_phone: findUser(store, book.owner_id).phone,
  };
}

export function setBookHidden(
  admin: DbAdmin,
  bookId: string,
  hidden: boolean,
  reason: string,
): { id: string; status: BookStatus } {
  requireCapability(admin, "books");
  const store = db();
  const book = findBook(store, bookId);
  if (reason.trim().length < 3 || reason.length > 300) {
    throw new AppError("VALIDATION_001", { field: "reason" });
  }
  const before = book.status;
  book.status = hidden ? "hidden" : "active";
  audit(store, admin, hidden ? "book_hide" : "book_unhide", book.id, before, book.status);
  addNotification(store, {
    userId: book.owner_id,
    type: "system",
    title: hidden ? "کتاب شما پنهان شد" : "کتاب شما دوباره منتشر شد",
    body: hidden
      ? `«${book.title}» توسط پشتیبانی از فهرست عمومی پنهان شد. دلیل: ${reason.trim()}`
      : `«${book.title}» دوباره در فهرست عمومی نمایش داده می‌شود.`,
    target: `/books/${book.id}/detail-owner`,
  });
  return { id: book.id, status: book.status };
}

function adminLoanRow(store: Db, loan: DbLoan): AdminLoanRow {
  const book = findBook(store, loan.book_id);
  return {
    id: loan.id,
    book_title: book.title,
    owner_name: findUser(store, loan.owner_id).display_name,
    borrower_name: findUser(store, loan.borrower_id).display_name,
    status: loan.status,
    overdue_days:
      loan.status === "active" && loan.due_date && new Date(loan.due_date).getTime() < Date.now()
        ? Math.max(1, Math.ceil((Date.now() - new Date(loan.due_date).getTime()) / 86_400_000))
        : 0,
    due_date: loan.due_date,
    created_at: loan.created_at,
  };
}

export function listAdminLoans(
  admin: DbAdmin,
  query: { status?: string; q?: string; page?: number; limit?: number },
): { data: AdminLoanRow[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  requireCapability(admin, "loans");
  const store = db();
  runJobs(store);
  const q = (query.q ?? "").trim().toLowerCase();
  const loans = store.loans
    .filter((l) => {
      if (!query.status || query.status === "all") return true;
      if (query.status === "open") {
        return l.status === "awaiting_payment" || l.status === "awaiting_handover" || l.status === "active";
      }
      if (query.status === "overdue") {
        return l.status === "active" && l.due_date && new Date(l.due_date).getTime() < Date.now();
      }
      return l.status === query.status;
    })
    .filter((l) => {
      if (!q) return true;
      const book = findBook(store, l.book_id);
      return `${book.title} ${findUser(store, l.owner_id).display_name} ${findUser(store, l.borrower_id).display_name}`
        .toLowerCase()
        .includes(q);
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((l) => adminLoanRow(store, l));
  return paginate(loans, query.page ?? 1, query.limit ?? 20);
}

export function getAdminLoan(admin: DbAdmin, loanId: string): AdminLoanDetail {
  requireCapability(admin, "loans");
  const store = db();
  runJobs(store);
  const loan = findLoan(store, loanId);
  const book = findBook(store, loan.book_id);
  const owner = findUser(store, loan.owner_id);
  const borrower = findUser(store, loan.borrower_id);
  const detail = toLoanDetail(store, loan, loan.owner_id);
  return {
    id: loan.id,
    status: loan.status,
    book: {
      id: book.id,
      title: book.title,
      author: book.author,
      cover_url: coverOf(book),
      status: book.status,
    },
    owner: { id: owner.id, display_name: owner.display_name, phone: owner.phone },
    borrower: { id: borrower.id, display_name: borrower.display_name, phone: borrower.phone },
    payment: detail.payment,
    refund_status: loan.refund_status,
    refunded_at: loan.refunded_at,
    renewal_status: loan.renewal_status,
    renewal_count: loan.renewal_count,
    due_date: loan.due_date,
    overdue_days: detail.overdue_days,
    handover_at: loan.handover_at,
    returned_at: loan.returned_at,
    created_at: loan.created_at,
    cancel_reason: loan.cancel_reason,
    events: detail.events,
    disputes: store.disputes
      .filter((d) => d.loan_id === loan.id)
      .map((d) => ({ id: d.id, status: d.status, type: d.type })),
    code_state: {
      handover_sent: Boolean(loan.codes.handover.sent_at),
      handover_locked: loan.codes.handover.locked,
      return_sent: Boolean(loan.codes.return.sent_at),
      return_locked: loan.codes.return.locked,
    },
    can_force_cancel:
      can(admin, "force_cancel") &&
      (loan.status === "awaiting_payment" ||
        loan.status === "awaiting_handover" ||
        loan.status === "active"),
    next_action: detail.next_action,
  };
}

export function forceCancelLoan(
  admin: DbAdmin,
  loanId: string,
  reason: string,
): AdminLoanDetail {
  requireCapability(admin, "force_cancel");
  const store = db();
  const loan = findLoan(store, loanId);
  if (reason.trim().length < 5 || reason.length > 300) {
    throw new AppError("VALIDATION_001", { field: "reason" });
  }
  if (loan.status === "completed" || loan.status === "cancelled" || loan.status === "expired") {
    throw new AppError("REQ_005", { reason: "terminal" });
  }
  const payment = store.payments.find((p) => p.id === loan.payment_id);
  const wasPaid = payment?.status === "paid";
  const before = loan.status;
  loan.status = "cancelled";
  loan.cancelled_at = nowIso();
  loan.cancelled_by = admin.id;
  loan.cancel_reason = `[مدیریت] ${reason.trim()}`;
  if (wasPaid && payment && !loan.handover_at) {
    loan.refund_status = "refunded";
    loan.refunded_at = nowIso();
    store.ledger.push(
      {
        id: newId("fl"),
        ledger: "fund",
        type: "refund_reversal",
        amount_irr: -payment.fund_share_irr,
        reference: payment.track_id,
        note: "برگشت هزینهٔ مشارکت پس از لغو مدیریتی پیش از تحویل",
        actor: admin.name,
        created_at: nowIso(),
      },
      {
        id: newId("pl"),
        ledger: "platform",
        type: "refund_reversal",
        amount_irr: -payment.platform_share_irr,
        reference: payment.track_id,
        note: "برگشت سهم پلتفرم پس از لغو مدیریتی پیش از تحویل",
        actor: admin.name,
        created_at: nowIso(),
      },
    );
    addEvent(store, loan.id, "refunded", "هزینهٔ مشارکت بازپرداخت شد", null);
  }
  addEvent(store, loan.id, "admin_cancelled", "امانت توسط مدیریت لغو شد", admin.id);
  audit(store, admin, "loan_force_cancel", loan.id, before, "cancelled");
  for (const participant of [loan.owner_id, loan.borrower_id]) {
    addNotification(store, {
      userId: participant,
      type: "system",
      title: "امانت توسط پشتیبانی لغو شد",
      body: `امانت «${findBook(store, loan.book_id).title}» لغو شد. دلیل: ${reason.trim()}`,
      target: `/loans/${loan.id}`,
    });
  }
  return getAdminLoan(admin, loan.id);
}

function disputeRow(store: Db, dispute: DbDispute): AdminDisputeRow {
  const loan = store.loans.find((l) => l.id === dispute.loan_id);
  const book = loan ? findBook(store, loan.book_id) : null;
  const claimant = dispute.claimed_by
    ? store.admins.find((a) => a.id === dispute.claimed_by)
    : null;
  return {
    id: dispute.id,
    book_title: book?.title ?? "—",
    type: dispute.type,
    status: dispute.status,
    created_at: dispute.created_at,
    age_days: Math.max(
      0,
      Math.floor((Date.now() - new Date(dispute.created_at).getTime()) / 86_400_000),
    ),
    assignee: dispute.claimed_by_name ?? claimant?.name ?? null,
  };
}

export function listAdminDisputes(
  admin: DbAdmin,
  query: { status?: string; page?: number; limit?: number },
): { data: AdminDisputeRow[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  requireCapability(admin, "disputes");
  const store = db();
  const rows = store.disputes
    .filter((d) => !query.status || query.status === "all" || d.status === query.status)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((d) => disputeRow(store, d));
  return paginate(rows, query.page ?? 1, query.limit ?? 20);
}

export function getAdminDispute(admin: DbAdmin, disputeId: string): AdminDisputeDetail {
  requireCapability(admin, "disputes");
  const store = db();
  const dispute = store.disputes.find((d) => d.id === disputeId);
  if (!dispute) throw new AppError("NOT_FOUND_001");
  const loan = findLoan(store, dispute.loan_id);
  const book = findBook(store, loan.book_id);
  const owner = findUser(store, loan.owner_id);
  const borrower = findUser(store, loan.borrower_id);
  const claimant = dispute.claimed_by
    ? store.admins.find((a) => a.id === dispute.claimed_by)
    : null;
  const canDecide =
    can(admin, "decide_dispute") &&
    (dispute.status === "under_review" || dispute.status === "open");
  return {
    id: dispute.id,
    loan_id: loan.id,
    book_title: book.title,
    loan_status: loan.status,
    type: dispute.type,
    description: dispute.description,
    status: dispute.status,
    created_at: dispute.created_at,
    updated_at: dispute.updated_at,
    decided_at: dispute.decided_at,
    opened_by_name: findUser(store, dispute.opened_by).display_name,
    claimed_by_name: dispute.claimed_by_name ?? claimant?.name ?? null,
    decision:
      dispute.decision_outcome && dispute.decision_note
        ? {
            outcome: dispute.decision_outcome,
            note: dispute.decision_note,
            compensation_amount_irr: dispute.compensation_amount_irr,
            payout_ref: dispute.payout_ref ?? null,
            payout_at: dispute.payout_at ?? null,
          }
        : null,
    evidence: store.evidence
      .filter((e) => e.dispute_id === dispute.id)
      .map((e) => ({ id: e.id, url: e.url, created_at: e.created_at })),
    timeline: store.disputeEvents
      .filter((e) => e.dispute_id === dispute.id)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .map((e) => ({ id: e.id, title: e.title, created_at: e.created_at })),
    owner: { id: owner.id, display_name: owner.display_name, phone: owner.phone },
    borrower: { id: borrower.id, display_name: borrower.display_name, phone: borrower.phone },
    compensation_cap_irr: store.settings.compensation_cap_irr,
    can_claim:
      can(admin, "claim_dispute") &&
      (dispute.status === "open" || (!dispute.claimed_by && dispute.status === "under_review")),
    can_decide: canDecide,
    can_payout:
      can(admin, "payout") &&
      dispute.status === "resolved_compensated" &&
      Boolean(dispute.decision_outcome === "compensate") &&
      !dispute.payout_ref,
  };
}

export function claimDispute(admin: DbAdmin, disputeId: string): AdminDisputeDetail {
  requireCapability(admin, "claim_dispute");
  const store = db();
  const dispute = store.disputes.find((d) => d.id === disputeId);
  if (!dispute) throw new AppError("NOT_FOUND_001");
  if (dispute.claimed_by && dispute.claimed_by !== admin.id) {
    throw new AppError("CONFLICT_001", { reason: "claimed" });
  }
  if (dispute.status === "resolved_no_action" || dispute.status === "resolved_compensated" || dispute.status === "closed") {
    throw new AppError("CONFLICT_001", { reason: "closed" });
  }
  dispute.status = "under_review";
  dispute.claimed_by = admin.id;
  dispute.claimed_by_name = admin.name;
  dispute.updated_at = nowIso();
  store.disputeEvents.push({
    id: newId("de"),
    dispute_id: dispute.id,
    title: "پرونده به کارشناس اختلاف ارجاع شد",
    created_at: nowIso(),
  });
  audit(store, admin, "dispute_claim", dispute.id, "open", "under_review");
  return getAdminDispute(admin, dispute.id);
}

export function decideDispute(
  admin: DbAdmin,
  disputeId: string,
  input: { outcome?: string; note?: string; compensation_amount_irr?: number },
): AdminDisputeDetail {
  requireCapability(admin, "decide_dispute");
  const store = db();
  const dispute = store.disputes.find((d) => d.id === disputeId);
  if (!dispute) throw new AppError("NOT_FOUND_001");
  if (dispute.status !== "open" && dispute.status !== "under_review") {
    throw new AppError("CONFLICT_001", { reason: "decided" });
  }
  if (dispute.claimed_by && dispute.claimed_by !== admin.id) {
    throw new AppError("CONFLICT_001", { reason: "claimed_by_other" });
  }
  const note = (input.note ?? "").trim();
  if (note.length < 10 || note.length > 1500) {
    throw new AppError("VALIDATION_001", { field: "note" });
  }
  const outcome = input.outcome;
  if (outcome !== "no_action" && outcome !== "compensate") {
    throw new AppError("VALIDATION_001", { field: "outcome" });
  }
  let amount: number | null = null;
  if (outcome === "compensate") {
    amount = input.compensation_amount_irr ?? 0;
    if (!Number.isInteger(amount) || amount <= 0 || amount > store.settings.compensation_cap_irr) {
      throw new AppError("DISP_004");
    }
  }
  dispute.status = outcome === "compensate" ? "resolved_compensated" : "resolved_no_action";
  dispute.claimed_by = admin.id;
  dispute.decided_at = nowIso();
  dispute.updated_at = nowIso();
  dispute.decision_outcome = outcome;
  dispute.decision_note = note;
  dispute.compensation_amount_irr = amount;
  if (outcome === "compensate" && amount) {
    store.ledger.push({
      id: newId("fl"),
      ledger: "fund",
      type: "compensation_out",
      amount_irr: -amount,
      reference: dispute.id,
      note: `جبران خسارت پروندهٔ اختلاف — ${dispute.type}`,
      actor: admin.name,
      created_at: nowIso(),
    });
  }
  store.disputeEvents.push({
    id: newId("de"),
    dispute_id: dispute.id,
    title: outcome === "compensate" ? "رأی صادر شد: جبران خسارت" : "رأی صادر شد: بدون اقدام",
    created_at: nowIso(),
  });
  const loan = findLoan(store, dispute.loan_id);
  for (const participant of [loan.owner_id, loan.borrower_id]) {
    addNotification(store, {
      userId: participant,
      type: "dispute",
      title: "پروندهٔ اختلاف بررسی شد",
      body:
        outcome === "compensate"
          ? "رأی پروندهٔ اختلاف صادر شد و جبران خسارت تأیید شد."
          : "رأی پروندهٔ اختلاف صادر شد؛ اقدامی لازم نیست.",
      target: `/disputes/${dispute.id}`,
    });
  }
  audit(store, admin, "dispute_decide", dispute.id, "under_review", dispute.status);
  return getAdminDispute(admin, dispute.id);
}

export function markDisputePayout(
  admin: DbAdmin,
  disputeId: string,
  reference: string,
): AdminDisputeDetail {
  requireCapability(admin, "payout");
  const store = db();
  const dispute = store.disputes.find((d) => d.id === disputeId);
  if (!dispute) throw new AppError("NOT_FOUND_001");
  if (dispute.status !== "resolved_compensated" || !dispute.compensation_amount_irr) {
    throw new AppError("CONFLICT_001", { reason: "not_compensated" });
  }
  if (dispute.payout_ref) throw new AppError("CONFLICT_001", { reason: "already_paid" });
  if (reference.trim().length < 3 || reference.length > 100) {
    throw new AppError("VALIDATION_001", { field: "reference" });
  }
  dispute.payout_ref = reference.trim();
  dispute.payout_at = nowIso();
  dispute.updated_at = nowIso();
  store.disputeEvents.push({
    id: newId("de"),
    dispute_id: dispute.id,
    title: "جبران خسارت به ذی‌نفع پرداخت شد",
    created_at: nowIso(),
  });
  audit(store, admin, "dispute_payout", dispute.id, null, reference.trim());
  return getAdminDispute(admin, dispute.id);
}

export function getSettings(admin: DbAdmin): SettingsValues {
  requireCapability(admin, "settings");
  return { ...db().settings };
}

const SETTING_RANGES: Record<keyof SettingsValues, { min: number; max: number }> = {
  participation_amount_irr: { min: 100_000, max: 50_000_000 },
  fund_share_percent: { min: 0, max: 100 },
  compensation_cap_irr: { min: 100_000, max: 100_000_000 },
  payment_deadline_hours: { min: 1, max: 72 },
  request_expiry_hours: { min: 1, max: 168 },
  active_loans_limit: { min: 1, max: 10 },
  renewal_days: { min: 1, max: 90 },
  renewal_max_count: { min: 1, max: 1 },
  dispute_window_days: { min: 0, max: 30 },
  rating_window_days: { min: 0, max: 90 },
  max_book_images: { min: 1, max: 5 },
  max_active_listings: { min: 1, max: 100 },
};

export function updateSettings(
  admin: DbAdmin,
  patch: Partial<SettingsValues>,
): SettingsValues {
  requireCapability(admin, "settings");
  const store = db();
  const before = JSON.stringify(store.settings);
  for (const key of Object.keys(patch) as (keyof SettingsValues)[]) {
    const value = patch[key];
    if (value === undefined) continue;
    if (typeof value !== "number" || !Number.isInteger(value)) {
      throw new AppError("VALIDATION_001", { field: key });
    }
    const range = SETTING_RANGES[key];
    if (!range || value < range.min || value > range.max) {
      throw new AppError("VALIDATION_001", { field: key });
    }
    store.settings[key] = value;
  }
  audit(store, admin, "settings_update", "settings", before, JSON.stringify(store.settings));
  return { ...store.settings };
}

function ledgerWithBalances(store: Db, ledger: "fund" | "platform"): LedgerEntry[] {
  const entries = store.ledger
    .filter((l) => l.ledger === ledger)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  let balance = 0;
  return entries.map((e) => {
    balance += e.amount_irr;
    return {
      id: e.id,
      ledger: e.ledger,
      type: e.type as LedgerEntry["type"],
      amount_irr: e.amount_irr,
      balance_after_irr: balance,
      reference: e.reference,
      note: e.note,
      actor: e.actor,
      created_at: e.created_at,
    };
  });
}

export function listLedger(
  admin: DbAdmin,
  ledger: "fund" | "platform",
  query: { type?: string; page?: number; limit?: number },
): { data: LedgerEntry[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  requireCapability(admin, ledger === "fund" ? "fund_ledger" : "platform_ledger");
  const store = db();
  const entries = ledgerWithBalances(store, ledger)
    .filter((e) => !query.type || query.type === "all" || e.type === query.type)
    .reverse();
  return paginate(entries, query.page ?? 1, query.limit ?? 30);
}

export function exportLedgerCsv(admin: DbAdmin, ledger: "fund" | "platform"): string {
  requireCapability(admin, ledger === "fund" ? "fund_ledger" : "platform_ledger");
  const rows = ledgerWithBalances(db(), ledger).reverse();
  const header = "id,type,amount_irr,balance_after_irr,reference,note,actor,created_at";
  const lines = rows.map((r) =>
    [
      r.id,
      r.type,
      r.amount_irr,
      r.balance_after_irr,
      r.reference ?? "",
      `"${(r.note ?? "").replace(/"/g, '""')}"`,
      r.actor,
      r.created_at,
    ].join(","),
  );
  return [header, ...lines].join("\n");
}

export function adjustLedger(
  admin: DbAdmin,
  ledger: "fund" | "platform",
  amountIrr: number,
  note: string,
): LedgerEntry {
  requireCapability(admin, "settings");
  if (!Number.isInteger(amountIrr) || amountIrr === 0 || Math.abs(amountIrr) > 1_000_000_000_000) {
    throw new AppError("VALIDATION_001", { field: "amount_irr" });
  }
  const trimmed = note.trim();
  if (trimmed.length < 5 || trimmed.length > 300) {
    throw new AppError("VALIDATION_001", { field: "note" });
  }
  const store = db();
  const entryId = newId(ledger === "fund" ? "fl" : "pl");
  store.ledger.push({
    id: entryId,
    ledger,
    type: "adjustment",
    amount_irr: amountIrr,
    reference: null,
    note: trimmed,
    actor: admin.name,
    created_at: nowIso(),
  });
  audit(store, admin, "ledger_adjustment", `${ledger}:${entryId}`, null, String(amountIrr));
  const balance = ledgerWithBalances(store, ledger).reduce((sum, e) => sum + e.amount_irr, 0);
  return {
    id: entryId,
    ledger,
    type: "adjustment",
    amount_irr: amountIrr,
    balance_after_irr: balance,
    reference: null,
    note: trimmed,
    actor: admin.name,
    created_at: nowIso(),
  };
}

export function listAudit(
  admin: DbAdmin,
  query: { q?: string; action?: string; page?: number; limit?: number },
): { data: AuditEntry[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  requireCapability(admin, "audit");
  const store = db();
  const q = (query.q ?? "").trim().toLowerCase();
  const entries = store.audit
    .filter((a) => !query.action || query.action === "all" || a.action === query.action)
    .filter((a) => !q || `${a.actor_name} ${a.target} ${a.action}`.toLowerCase().includes(q))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map<AuditEntry>((a) => ({
      id: a.id,
      actor: a.actor_name,
      action: a.action,
      target: a.target,
      before: a.before,
      after: a.after,
      request_id: a.request_id,
      created_at: a.created_at,
    }));
  return paginate(entries, query.page ?? 1, query.limit ?? 30);
}

export function listSmsLogs(
  admin: DbAdmin,
  query: { type?: string; status?: string; page?: number; limit?: number },
): { data: SmsLogEntry[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  requireCapability(admin, "sms");
  const store = db();
  const entries = store.sms
    .filter((s) => !query.type || query.type === "all" || s.type === query.type)
    .filter((s) => !query.status || query.status === "all" || s.status === query.status)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map<SmsLogEntry>((s) => ({
      id: s.id,
      type: s.type,
      status: s.status,
      phone_masked: maskPhone(s.phone),
      provider_ref: s.provider_ref,
      error_category: s.error_category,
      created_at: s.created_at,
    }));
  return paginate(entries, query.page ?? 1, query.limit ?? 30);
}
