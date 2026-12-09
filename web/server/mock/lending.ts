import { AppError } from "@/lib/errors";
import type {
  CodeState,
  LoanActionKey,
  LoanDetail,
  LoanEvent,
  LoanListItem,
  LoanStatus,
  PaymentSummary,
  Rating,
  RequestDetail,
  RequestItem,
} from "@/lib/types";
import { newId, type Db, type DbLoan, type DbRequest, type DbUser } from "./db";
import {
  addEvent,
  addNotification,
  addSms,
  assertProfileComplete,
  bookAvailability,
  coverOf,
  db,
  findBook,
  findLoan,
  findUser,
  isParticipant,
  nowIso,
  paginate,
  runJobs,
  toBookDetail,
  toCounterparty,
  computedStats,
} from "./shared";

const TERMINAL: LoanStatus[] = ["completed", "cancelled", "expired"];
const OPEN_STATUSES: LoanStatus[] = ["awaiting_payment", "awaiting_handover", "active"];
const MOCK_CODE = "123456";

function isOverdue(loan: DbLoan): boolean {
  return loan.status === "active" && loan.due_date !== null && new Date(loan.due_date).getTime() < Date.now();
}

export function overdueDays(loan: DbLoan): number {
  if (!isOverdue(loan) || !loan.due_date) return 0;
  return Math.max(1, Math.ceil((Date.now() - new Date(loan.due_date).getTime()) / 86_400_000));
}

function openLoansAsBorrower(store: Db, userId: string): number {
  return store.loans.filter(
    (l) => l.borrower_id === userId && OPEN_STATUSES.includes(l.status),
  ).length;
}

function toRequestItem(store: Db, request: DbRequest, viewerId: string): RequestItem {
  const book = findBook(store, request.book_id);
  const role = request.owner_id === viewerId ? "owner" : "borrower";
  const otherId = role === "owner" ? request.borrower_id : request.owner_id;
  return {
    id: request.id,
    book: {
      id: book.id,
      title: book.title,
      author: book.author,
      cover_url: coverOf(book),
    },
    counterparty: toCounterparty(store, otherId),
    status: request.status,
    created_at: request.created_at,
    expires_at: request.expires_at,
    loan_id: request.loan_id,
    conversation_id: request.conversation_id,
    role,
  };
}

export function listRequests(
  user: DbUser,
  query: { direction?: string; status?: string; page?: number; limit?: number },
): { data: RequestItem[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  const store = db();
  runJobs(store);
  const direction = query.direction === "outgoing" ? "outgoing" : "incoming";
  const items = store.requests
    .filter((r) =>
      direction === "incoming" ? r.owner_id === user.id : r.borrower_id === user.id,
    )
    .filter((r) => !query.status || query.status === "all" || r.status === query.status)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((r) => toRequestItem(store, r, user.id));
  return paginate(items, query.page ?? 1, query.limit ?? 20);
}

export function getRequestDetail(user: DbUser, requestId: string): RequestDetail {
  const store = db();
  runJobs(store);
  const request = store.requests.find((r) => r.id === requestId);
  if (!request || (request.owner_id !== user.id && request.borrower_id !== user.id)) {
    throw new AppError("REQ_007");
  }
  const base = toRequestItem(store, request, user.id);
  const otherId = request.owner_id === user.id ? request.borrower_id : request.owner_id;
  const other = findUser(store, otherId);
  const book = findBook(store, request.book_id);
  const pending = request.status === "pending" && new Date(request.expires_at).getTime() > Date.now();
  return {
    ...base,
    counterparty_stats: computedStats(store, other.id),
    can_accept:
      request.owner_id === user.id &&
      pending &&
      book.status === "active" &&
      bookAvailability(store, book) === "available" &&
      other.status === "active" &&
      openLoansAsBorrower(store, other.id) < store.settings.active_loans_limit,
    can_reject: request.owner_id === user.id && pending,
    can_cancel: request.borrower_id === user.id && pending,
  };
}

export function createRequest(user: DbUser, bookId: string): RequestItem {
  const store = db();
  runJobs(store);
  assertProfileComplete(user);
  const book = findBook(store, bookId);
  if (book.owner_id === user.id) throw new AppError("REQ_002");
  if (book.status !== "active" || bookAvailability(store, book) !== "available") {
    throw new AppError("REQ_001");
  }
  if (openLoansAsBorrower(store, user.id) >= store.settings.active_loans_limit) {
    throw new AppError("REQ_003");
  }
  const duplicate = store.requests.find(
    (r) => r.book_id === bookId && r.borrower_id === user.id && r.status === "pending",
  );
  if (duplicate) throw new AppError("REQ_004");
  if (store.loans.some((l) => l.book_id === bookId && l.borrower_id === user.id && !TERMINAL.includes(l.status))) {
    throw new AppError("REQ_004");
  }
  const now = Date.now();
  const conversationId = newId("c");
  const request: DbRequest = {
    id: newId("r"),
    book_id: book.id,
    owner_id: book.owner_id,
    borrower_id: user.id,
    status: "pending",
    created_at: nowIso(),
    expires_at: new Date(now + store.settings.request_expiry_hours * 3_600_000).toISOString(),
    responded_at: null,
    loan_id: null,
    conversation_id: conversationId,
  };
  store.requests.push(request);
  store.conversations.push({
    id: conversationId,
    request_id: request.id,
    loan_id: null,
    book_id: book.id,
    owner_id: book.owner_id,
    borrower_id: user.id,
    created_at: request.created_at,
  });
  addNotification(store, {
    userId: book.owner_id,
    type: "request",
    title: `درخواست تازه برای ${book.title}`,
    body: `${user.display_name} برای کتاب «${book.title}» درخواست امانت ثبت کرده است.`,
    target: `/requests/${request.id}`,
  });
  return toRequestItem(store, request, user.id);
}

export function rejectRequest(user: DbUser, requestId: string): RequestItem {
  const store = db();
  const request = store.requests.find((r) => r.id === requestId);
  if (!request || request.owner_id !== user.id) throw new AppError("REQ_007");
  if (request.status !== "pending") throw new AppError("REQ_006");
  if (new Date(request.expires_at).getTime() <= Date.now()) {
    runJobs(store);
    throw new AppError("REQ_006");
  }
  request.status = "rejected";
  request.responded_at = nowIso();
  addNotification(store, {
    userId: request.borrower_id,
    type: "request",
    title: "درخواست شما پذیرفته نشد",
    body: `درخواست امانت شما برای «${findBook(store, request.book_id).title}» پذیرفته نشد.`,
    target: `/requests/${request.id}`,
  });
  return toRequestItem(store, request, user.id);
}

export function cancelRequest(user: DbUser, requestId: string): RequestItem {
  const store = db();
  const request = store.requests.find((r) => r.id === requestId);
  if (!request || request.borrower_id !== user.id) throw new AppError("REQ_007");
  if (request.status !== "pending") throw new AppError("REQ_006");
  request.status = "cancelled";
  request.responded_at = nowIso();
  return toRequestItem(store, request, user.id);
}

export function acceptRequest(user: DbUser, requestId: string): LoanDetail {
  const store = db();
  runJobs(store);
  const request = store.requests.find((r) => r.id === requestId);
  if (!request || request.owner_id !== user.id) throw new AppError("REQ_007");
  if (request.status !== "pending") throw new AppError("REQ_006");
  if (new Date(request.expires_at).getTime() <= Date.now()) {
    request.status = "expired";
    request.responded_at = nowIso();
    throw new AppError("REQ_006");
  }
  const book = findBook(store, request.book_id);
  if (book.status !== "active" || bookAvailability(store, book) !== "available") {
    throw new AppError("REQ_001");
  }
  const borrower = findUser(store, request.borrower_id);
  if (borrower.status !== "active") throw new AppError("REQ_001");
  if (openLoansAsBorrower(store, borrower.id) >= store.settings.active_loans_limit) {
    throw new AppError("REQ_003");
  }

  const now = Date.now();
  const loanId = newId("l");
  const paymentId = newId("p");
  const settings = store.settings;
  const fundShare = Math.round((settings.participation_amount_irr * settings.fund_share_percent) / 100);
  const platformShare = settings.participation_amount_irr - fundShare;
  store.payments.push({
    id: paymentId,
    loan_id: loanId,
    user_id: borrower.id,
    amount_irr: settings.participation_amount_irr,
    fund_share_percent: settings.fund_share_percent,
    fund_share_irr: fundShare,
    platform_share_irr: platformShare,
    status: "pending",
    track_id: `ZBL-${Math.floor(100000 + Math.random() * 899999)}`,
    reference: null,
    created_at: nowIso(),
    paid_at: null,
    failed_at: null,
  });
  const loan: DbLoan = {
    id: loanId,
    book_id: book.id,
    owner_id: user.id,
    borrower_id: borrower.id,
    request_id: request.id,
    status: "awaiting_payment",
    created_at: nowIso(),
    accepted_at: nowIso(),
    payment_deadline_at: new Date(now + settings.payment_deadline_hours * 3_600_000).toISOString(),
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
    payment_id: paymentId,
    refund_status: "none",
    refunded_at: null,
    codes: {
      handover: { sent_at: null, expires_at: null, attempts: 0, locked: false, sends: 0, last_send_at: null },
      return: { sent_at: null, expires_at: null, attempts: 0, locked: false, sends: 0, last_send_at: null },
    },
    shared_phone_ids: [],
  };
  store.loans.push(loan);
  request.status = "accepted";
  request.responded_at = nowIso();
  request.loan_id = loan.id;
  const conversation = store.conversations.find((c) => c.id === request.conversation_id);
  if (conversation) conversation.loan_id = loan.id;
  for (const other of store.requests) {
    if (other.id !== request.id && other.book_id === book.id && other.status === "pending") {
      other.status = "rejected";
      other.responded_at = nowIso();
      addNotification(store, {
        userId: other.borrower_id,
        type: "request",
        title: "درخواست شما پذیرفته نشد",
        body: `کتاب «${book.title}» به امانت‌گیرندهٔ دیگری سپرده شد.`,
        target: `/requests/${other.id}`,
      });
    }
  }
  addEvent(store, loan.id, "request_accepted", "درخواست پذیرفته شد", user.id);
  addNotification(store, {
    userId: borrower.id,
    type: "payment",
    title: "درخواست شما پذیرفته شد",
    body: `برای «${book.title}» تا ${settings.payment_deadline_hours} ساعت دیگر هزینهٔ مشارکت را پرداخت کنید.`,
    target: `/loans/${loan.id}`,
  });
  return toLoanDetail(store, loan, user.id);
}

export function listLoans(
  user: DbUser,
  query: { role?: string; status?: string; page?: number; limit?: number },
): { data: LoanListItem[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  const store = db();
  runJobs(store);
  const role = query.role ?? "all";
  const status = query.status ?? "all";
  let loans = store.loans.filter((l) => isParticipant(l, user.id));
  if (role === "owner") loans = loans.filter((l) => l.owner_id === user.id);
  if (role === "borrower") loans = loans.filter((l) => l.borrower_id === user.id);
  if (status === "open") loans = loans.filter((l) => OPEN_STATUSES.includes(l.status));
  else if (status === "completed") loans = loans.filter((l) => l.status === "completed");
  else if (status === "cancelled") loans = loans.filter((l) => l.status === "cancelled" || l.status === "expired");
  else if (status !== "all") loans = loans.filter((l) => l.status === status);
  loans = loans.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const data: LoanListItem[] = loans.map((loan) => {
    const book = findBook(store, loan.book_id);
    const otherId = loan.owner_id === user.id ? loan.borrower_id : loan.owner_id;
    return {
      id: loan.id,
      book: { id: book.id, title: book.title, author: book.author, cover_url: coverOf(book) },
      counterparty: toCounterparty(store, otherId),
      role: loan.owner_id === user.id ? "owner" : "borrower",
      status: loan.status,
      due_date: loan.due_date,
      overdue_days: overdueDays(loan),
      next_action: nextActionLabel(store, loan, loan.owner_id === user.id ? "owner" : "borrower"),
      created_at: loan.created_at,
    };
  });
  return paginate(data, query.page ?? 1, query.limit ?? 20);
}

function nextActionLabel(store: Db, loan: DbLoan, role: "owner" | "borrower"): string | null {
  if (loan.status === "awaiting_payment") {
    return role === "borrower" ? "پرداخت هزینهٔ مشارکت" : "در انتظار پرداخت امانت‌گیرنده";
  }
  if (loan.status === "awaiting_handover") {
    return role === "owner" ? "تأیید تحویل با کد" : "در انتظار تحویل کتاب";
  }
  if (loan.status === "active") {
    if (role === "owner") {
      return loan.renewal_status === "requested" ? "تمدید در انتظار تأیید شما" : "کتاب در امانت است";
    }
    return isOverdue(loan) ? "بازگرداندن کتاب (تأخیر)" : "بازگرداندن کتاب";
  }
  if (loan.status === "completed") {
    if (canRate(store, loan, role === "owner" ? loan.owner_id : loan.borrower_id)) {
      return "ثبت امتیاز";
    }
    return "تکمیل‌شده";
  }
  if (loan.status === "cancelled") return "لغوشده";
  return "منقضی‌شده";
}

function paymentSummary(store: Db, loan: DbLoan): PaymentSummary {
  const payment = store.payments.find((p) => p.id === loan.payment_id);
  return {
    amount_irr: payment?.amount_irr ?? store.settings.participation_amount_irr,
    fund_share_irr: payment?.fund_share_irr ?? 0,
    platform_share_irr: payment?.platform_share_irr ?? 0,
    status: payment?.status ?? "pending",
    deadline_at: loan.payment_deadline_at,
    paid_at: payment?.paid_at ?? null,
    reference: payment?.track_id ?? null,
  };
}

function codeState(loan: DbLoan): CodeState | null {
  let kind: "handover" | "return" | null = null;
  if (loan.status === "awaiting_handover") kind = "handover";
  else if (loan.status === "active") kind = "return";
  if (!kind) return null;
  const code = kind === "handover" ? loan.codes.handover : loan.codes.return;
  const lastSend = code.last_send_at ? new Date(code.last_send_at).getTime() : 0;
  const cooldownEnds = lastSend ? new Date(lastSend + 120_000).toISOString() : null;
  return {
    kind,
    sent: Boolean(code.sent_at) && !code.locked,
    sent_at: code.sent_at,
    expires_at: code.expires_at,
    attempts_left: Math.max(0, 5 - code.attempts),
    locked: code.locked,
    sent_to: kind === "handover" ? "borrower" : "owner",
    cooldown_ends_at: cooldownEnds,
    resends_used: Math.max(0, code.sends - 1),
  };
}

function canCreateDispute(store: Db, loan: DbLoan): boolean {
  const hasOpen = store.disputes.some(
    (d) =>
      d.loan_id === loan.id &&
      (d.status === "open" || d.status === "under_review"),
  );
  if (hasOpen) return false;
  if (loan.status === "active") return true;
  if (loan.status === "completed" && loan.returned_at) {
    return Date.now() - new Date(loan.returned_at).getTime() <= store.settings.dispute_window_days * 86_400_000;
  }
  return false;
}

export function canRate(store: Db, loan: DbLoan, userId: string): boolean {
  if (loan.status !== "completed" || !loan.returned_at) return false;
  if (!isParticipant(loan, userId)) return false;
  const within =
    Date.now() - new Date(loan.returned_at).getTime() <= store.settings.rating_window_days * 86_400_000;
  if (!within) return false;
  return !store.ratings.some((r) => r.loan_id === loan.id && r.rater_id === userId);
}

function canRenew(store: Db, loan: DbLoan, userId: string): boolean {
  if (loan.borrower_id !== userId) return false;
  if (loan.status !== "active" || !loan.due_date) return false;
  if (loan.renewal_count >= store.settings.renewal_max_count) return false;
  if (loan.renewal_status === "requested" || loan.renewal_status === "approved") return false;
  return Date.now() <= new Date(loan.due_date).getTime() + 3 * 86_400_000;
}

function actionsFor(store: Db, loan: DbLoan, userId: string): LoanActionKey[] {
  const role = loan.owner_id === userId ? "owner" : "borrower";
  const actions: LoanActionKey[] = [];
  if (loan.status === "awaiting_payment") {
    if (
      role === "borrower" &&
      loan.payment_deadline_at &&
      new Date(loan.payment_deadline_at).getTime() > Date.now()
    ) {
      actions.push("pay");
    }
    actions.push("cancel");
  } else if (loan.status === "awaiting_handover") {
    if (role === "owner") {
      const code = loan.codes.handover;
      if (!code.sent_at || code.locked || (code.expires_at && new Date(code.expires_at).getTime() <= Date.now())) {
        actions.push("start_handover");
      } else {
        actions.push("confirm_handover");
      }
    }
    actions.push("share_phone", "cancel");
  } else if (loan.status === "active") {
    if (role === "borrower") {
      const code = loan.codes.return;
      if (!code.sent_at || (code.expires_at && new Date(code.expires_at).getTime() <= Date.now())) {
        actions.push("start_return");
      } else if (!code.locked) {
        actions.push("confirm_return");
      }
      if (canRenew(store, loan, userId)) actions.push("renew");
    }
    if (role === "owner" && loan.renewal_status === "requested") {
      actions.push("renew_approve", "renew_reject");
    }
    actions.push("share_phone");
    if (canCreateDispute(store, loan)) actions.push("dispute");
  } else if (loan.status === "completed") {
    if (canRate(store, loan, userId)) actions.push("rate");
    if (canCreateDispute(store, loan)) actions.push("dispute");
  }
  return actions;
}

export function toLoanDetail(store: Db, loan: DbLoan, viewerId: string): LoanDetail {
  const role = loan.owner_id === viewerId ? "owner" : "borrower";
  const book = findBook(store, loan.book_id);
  const otherId = role === "owner" ? loan.borrower_id : loan.owner_id;
  const other = findUser(store, otherId);
  const dispute = [...store.disputes]
    .filter((d) => d.loan_id === loan.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
  const events: LoanEvent[] = store.loanEvents
    .filter((e) => e.loan_id === loan.id)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((e) => ({
      id: e.id,
      type: e.type,
      title: e.title,
      actor: e.actor_id === null ? "system" : e.actor_id === viewerId ? "me" : "counterparty",
      created_at: e.created_at,
    }));
  return {
    id: loan.id,
    status: loan.status,
    role,
    book: toBookDetail(store, book, viewerId),
    counterparty: toCounterparty(store, other.id),
    counterparty_phone: loan.shared_phone_ids.includes(other.id) ? other.phone : null,
    my_phone_shared: loan.shared_phone_ids.includes(viewerId),
    payment: paymentSummary(store, loan),
    refund_status: loan.refund_status,
    due_date: loan.due_date,
    overdue_days: overdueDays(loan),
    handover_at: loan.handover_at,
    returned_at: loan.returned_at,
    renewal_status: loan.renewal_status,
    renewal_count: loan.renewal_count,
    can_request_renewal: canRenew(store, loan, viewerId),
    code: codeState(loan),
    events,
    actions: actionsFor(store, loan, viewerId),
    my_rating_submitted: store.ratings.some((r) => r.loan_id === loan.id && r.rater_id === viewerId),
    can_rate: canRate(store, loan, viewerId),
    dispute: dispute
      ? { id: dispute.id, status: dispute.status, type: dispute.type }
      : null,
    can_create_dispute: canCreateDispute(store, loan),
    conversation_id:
      store.requests.find((r) => r.id === loan.request_id)?.conversation_id ?? null,
    next_action: nextActionLabel(store, loan, role),
    created_at: loan.created_at,
  };
}

export function getLoanDetail(user: DbUser, loanId: string): LoanDetail {
  const store = db();
  runJobs(store);
  const loan = findLoan(store, loanId);
  if (!isParticipant(loan, user.id)) throw new AppError("NOT_FOUND_001");
  return toLoanDetail(store, loan, user.id);
}

export function initPayment(user: DbUser, loanId: string): {
  payment_id: string;
  redirect_url: string;
  amount_irr: number;
} {
  const store = db();
  runJobs(store);
  const loan = findLoan(store, loanId);
  if (loan.borrower_id !== user.id) throw new AppError("AUTHZ_001");
  if (loan.status !== "awaiting_payment") throw new AppError("PAY_005");
  if (!loan.payment_deadline_at || new Date(loan.payment_deadline_at).getTime() <= Date.now()) {
    throw new AppError("PAY_001");
  }
  let payment = store.payments.find((p) => p.id === loan.payment_id);
  if (payment?.status === "paid") throw new AppError("PAY_002");
  if (!payment || payment.status === "failed") {
    const settings = store.settings;
    const fundShare = Math.round((settings.participation_amount_irr * settings.fund_share_percent) / 100);
    const newPayment = {
      id: newId("p"),
      loan_id: loan.id,
      user_id: user.id,
      amount_irr: settings.participation_amount_irr,
      fund_share_percent: settings.fund_share_percent,
      fund_share_irr: fundShare,
      platform_share_irr: settings.participation_amount_irr - fundShare,
      status: "pending" as const,
      track_id: `ZBL-${Math.floor(100000 + Math.random() * 899999)}`,
      reference: null,
      created_at: nowIso(),
      paid_at: null,
      failed_at: null,
    };
    store.payments.push(newPayment);
    loan.payment_id = newPayment.id;
    payment = newPayment;
  }
  return {
    payment_id: payment.id,
    redirect_url: `/payment/mock?loan=${loan.id}&payment=${payment.id}`,
    amount_irr: payment.amount_irr,
  };
}

function applyPaidPayment(store: Db, loan: DbLoan, paymentId: string): void {
  const payment = store.payments.find((p) => p.id === paymentId);
  if (!payment) throw new AppError("PAY_004");
  if (payment.status === "paid") return;
  payment.status = "paid";
  payment.paid_at = nowIso();
  payment.reference = `MOCK-${payment.track_id}`;
  loan.status = "awaiting_handover";
  store.ledger.push(
    {
      id: newId("fl"),
      ledger: "fund",
      type: "contribution_in",
      amount_irr: payment.fund_share_irr,
      reference: payment.track_id,
      note: "سهم صندوق از هزینهٔ مشارکت",
      actor: "system",
      created_at: nowIso(),
    },
    {
      id: newId("pl"),
      ledger: "platform",
      type: "commission_in",
      amount_irr: payment.platform_share_irr,
      reference: payment.track_id,
      note: "سهم پلتفرم از هزینهٔ مشارکت",
      actor: "system",
      created_at: nowIso(),
    },
  );
  addEvent(store, loan.id, "payment_succeeded", "هزینهٔ مشارکت پرداخت شد", loan.borrower_id);
  addNotification(store, {
    userId: loan.owner_id,
    type: "payment",
    title: "پرداخت انجام شد",
    body: "هزینهٔ مشارکت پرداخت شد و کتاب آمادهٔ تحویل است. کد تحویل را برای امانت‌گیرنده بفرستید.",
    target: `/loans/${loan.id}`,
  });
}

export function simulatePayment(paymentId: string, success: boolean): { status: string; loan_id: string } {
  const store = db();
  runJobs(store);
  const payment = store.payments.find((p) => p.id === paymentId);
  if (!payment) throw new AppError("PAY_004");
  const loan = findLoan(store, payment.loan_id);
  if (payment.status === "paid") return { status: "paid", loan_id: loan.id };
  if (loan.status !== "awaiting_payment") throw new AppError("PAY_005");
  if (!success) {
    payment.status = "failed";
    payment.failed_at = nowIso();
    addEvent(store, loan.id, "payment_failed", "پرداخت ناموفق بود", loan.borrower_id);
    return { status: "failed", loan_id: loan.id };
  }
  applyPaidPayment(store, loan, payment.id);
  return { status: "paid", loan_id: loan.id };
}

export function handlePaymentCallback(trackId: string, success: boolean): { status: string; loan_id: string } {
  const store = db();
  const payment = store.payments.find((p) => p.track_id === trackId);
  if (!payment) throw new AppError("PAY_004");
  return simulatePayment(payment.id, success);
}

export function cancelLoan(user: DbUser, loanId: string, reason: string): LoanDetail {
  const store = db();
  runJobs(store);
  const loan = findLoan(store, loanId);
  if (!isParticipant(loan, user.id)) throw new AppError("NOT_FOUND_001");
  if (loan.status !== "awaiting_payment" && loan.status !== "awaiting_handover") {
    throw new AppError("REQ_005");
  }
  if (reason.length > 300) throw new AppError("VALIDATION_001", { field: "reason" });
  const payment = store.payments.find((p) => p.id === loan.payment_id);
  const wasPaid = payment?.status === "paid";
  if (wasPaid && loan.handover_at) throw new AppError("REFUND_001");
  loan.status = "cancelled";
  loan.cancelled_at = nowIso();
  loan.cancelled_by = user.id;
  loan.cancel_reason = reason.trim() || null;
  if (wasPaid && payment) {
    payment.status = "refunded";
    loan.refund_status = "refunded";
    loan.refunded_at = nowIso();
    store.ledger.push(
      {
        id: newId("fl"),
        ledger: "fund",
        type: "refund_reversal",
        amount_irr: -payment.fund_share_irr,
        reference: payment.track_id,
        note: "برگشت هزینهٔ مشارکت پس از لغو پیش از تحویل",
        actor: "system",
        created_at: nowIso(),
      },
      {
        id: newId("pl"),
        ledger: "platform",
        type: "refund_reversal",
        amount_irr: -payment.platform_share_irr,
        reference: payment.track_id,
        note: "برگشت سهم پلتفرم پس از لغو پیش از تحویل",
        actor: "system",
        created_at: nowIso(),
      },
    );
    addEvent(store, loan.id, "refunded", "هزینهٔ مشارکت بازپرداخت شد", null);
  } else if (payment && payment.status === "pending") {
    payment.status = "failed";
    payment.failed_at = nowIso();
  }
  addEvent(store, loan.id, "cancelled", "امانت لغو شد", user.id);
  const otherId = loan.owner_id === user.id ? loan.borrower_id : loan.owner_id;
  addNotification(store, {
    userId: otherId,
    type: "system",
    title: "امانت لغو شد",
    body: `امانت کتاب «${findBook(store, loan.book_id).title}» لغو شد.`,
    target: `/loans/${loan.id}`,
  });
  return toLoanDetail(store, loan, user.id);
}

export function sendHandoverCode(user: DbUser, loanId: string): CodeState {
  const store = db();
  runJobs(store);
  const loan = findLoan(store, loanId);
  if (loan.owner_id !== user.id) throw new AppError("CODE_005");
  if (loan.status !== "awaiting_handover") throw new AppError("CODE_005");
  const code = loan.codes.handover;
  if (code.sent_at && !code.locked && code.expires_at && new Date(code.expires_at).getTime() > Date.now()) {
    return codeState(loan) as CodeState;
  }
  if (code.last_send_at && Date.now() - new Date(code.last_send_at).getTime() < 120_000) {
    throw new AppError("CODE_004", {
      retry_after_seconds: Math.ceil(
        (120_000 - (Date.now() - new Date(code.last_send_at).getTime())) / 1000,
      ),
    });
  }
  if (code.sends >= 3) throw new AppError("CODE_004", { resends_exceeded: true });
  code.sent_at = nowIso();
  code.expires_at = new Date(Date.now() + 10 * 60_000).toISOString();
  code.attempts = 0;
  code.locked = false;
  code.sends += 1;
  code.last_send_at = nowIso();
  const borrower = findUser(store, loan.borrower_id);
  addSms(store, "handover", borrower.phone, "sent");
  addEvent(store, loan.id, "handover_code_sent", "کد تحویل برای امانت‌گیرنده پیامک شد", user.id);
  addNotification(store, {
    userId: borrower.id,
    type: "handover",
    title: "کد تحویل ارسال شد",
    body: "کد ۶ رقمی تحویل برای شما پیامک شد. آن را تنها به صاحب کتاب بگویید.",
    target: `/loans/${loan.id}`,
  });
  return codeState(loan) as CodeState;
}

export function confirmHandover(user: DbUser, loanId: string, code: string): LoanDetail {
  const store = db();
  const loan = findLoan(store, loanId);
  if (loan.owner_id !== user.id) throw new AppError("CODE_005");
  if (loan.status !== "awaiting_handover") throw new AppError("CODE_005");
  const state = loan.codes.handover;
  if (!state.sent_at) throw new AppError("CODE_002");
  if (!state.expires_at || new Date(state.expires_at).getTime() <= Date.now()) throw new AppError("CODE_002");
  if (state.locked) throw new AppError("CODE_003");
  if (code !== MOCK_CODE) {
    state.attempts += 1;
    if (state.attempts >= 5) {
      state.locked = true;
      throw new AppError("CODE_003");
    }
    throw new AppError("CODE_001", { attempts_left: 5 - state.attempts });
  }
  state.locked = true;
  loan.status = "active";
  loan.handover_at = nowIso();
  const book = findBook(store, loan.book_id);
  loan.due_date = new Date(Date.now() + book.duration_days * 86_400_000).toISOString();
  addEvent(store, loan.id, "handover_confirmed", "تحویل کتاب تأیید شد", user.id);
  addNotification(store, {
    userId: loan.borrower_id,
    type: "handover",
    title: "تحویل کتاب تأیید شد",
    body: `امانت «${book.title}» آغاز شد. موعد بازگشت در صفحهٔ امانت مشخص است.`,
    target: `/loans/${loan.id}`,
  });
  return toLoanDetail(store, loan, user.id);
}

export function sendReturnCode(user: DbUser, loanId: string): CodeState {
  const store = db();
  runJobs(store);
  const loan = findLoan(store, loanId);
  if (loan.borrower_id !== user.id) throw new AppError("CODE_005");
  if (loan.status !== "active") throw new AppError("CODE_005");
  const code = loan.codes.return;
  if (code.sent_at && !code.locked && code.expires_at && new Date(code.expires_at).getTime() > Date.now()) {
    return codeState(loan) as CodeState;
  }
  if (code.last_send_at && Date.now() - new Date(code.last_send_at).getTime() < 120_000) {
    throw new AppError("CODE_004", {
      retry_after_seconds: Math.ceil(
        (120_000 - (Date.now() - new Date(code.last_send_at).getTime())) / 1000,
      ),
    });
  }
  if (code.sends >= 3) throw new AppError("CODE_004", { resends_exceeded: true });
  code.sent_at = nowIso();
  code.expires_at = new Date(Date.now() + 10 * 60_000).toISOString();
  code.attempts = 0;
  code.locked = false;
  code.sends += 1;
  code.last_send_at = nowIso();
  const owner = findUser(store, loan.owner_id);
  addSms(store, "return", owner.phone, "sent");
  addEvent(store, loan.id, "return_code_sent", "کد بازگشت برای صاحب کتاب پیامک شد", user.id);
  addNotification(store, {
    userId: owner.id,
    type: "return",
    title: "کد بازگشت ارسال شد",
    body: "کد ۶ رقمی بازگشت برای شما پیامک شد. آن را تنها به امانت‌گیرنده بگویید.",
    target: `/loans/${loan.id}`,
  });
  return codeState(loan) as CodeState;
}

export function confirmReturn(user: DbUser, loanId: string, code: string): LoanDetail {
  const store = db();
  const loan = findLoan(store, loanId);
  if (loan.borrower_id !== user.id) throw new AppError("CODE_005");
  if (loan.status !== "active") throw new AppError("CODE_005");
  const state = loan.codes.return;
  if (!state.sent_at) throw new AppError("CODE_002");
  if (!state.expires_at || new Date(state.expires_at).getTime() <= Date.now()) throw new AppError("CODE_002");
  if (state.locked) throw new AppError("CODE_003");
  if (code !== MOCK_CODE) {
    state.attempts += 1;
    if (state.attempts >= 5) {
      state.locked = true;
      throw new AppError("CODE_003");
    }
    throw new AppError("CODE_001", { attempts_left: 5 - state.attempts });
  }
  state.locked = true;
  loan.status = "completed";
  loan.returned_at = nowIso();
  addEvent(store, loan.id, "completed", "بازگشت کتاب تأیید و امانت تکمیل شد", user.id);
  for (const participant of [loan.owner_id, loan.borrower_id]) {
    addNotification(store, {
      userId: participant,
      type: "rating",
      title: "امانت تکمیل شد",
      body: "اکنون می‌توانید تا ۳۰ روز به طرف مقابل امتیاز بدهید.",
      target: `/loans/${loan.id}`,
    });
  }
  return toLoanDetail(store, loan, user.id);
}

export function requestRenewal(user: DbUser, loanId: string): LoanDetail {
  const store = db();
  const loan = findLoan(store, loanId);
  if (loan.borrower_id !== user.id) throw new AppError("RENEW_003");
  if (loan.renewal_count >= store.settings.renewal_max_count) throw new AppError("RENEW_001");
  if (loan.status !== "active" || !loan.due_date) throw new AppError("RENEW_002");
  if (loan.renewal_status === "requested" || loan.renewal_status === "approved") {
    throw new AppError("RENEW_002");
  }
  if (Date.now() > new Date(loan.due_date).getTime() + 3 * 86_400_000) {
    throw new AppError("RENEW_002");
  }
  loan.renewal_status = "requested";
  loan.renewal_requested_by = user.id;
  loan.renewal_requested_at = nowIso();
  addEvent(store, loan.id, "renewal_requested", `تمدید ${store.settings.renewal_days} روزه درخواست شد`, user.id);
  addNotification(store, {
    userId: loan.owner_id,
    type: "renewal",
    title: "درخواست تمدید",
    body: `${user.display_name} برای امانت «${findBook(store, loan.book_id).title}» درخواست تمدید داده است.`,
    target: `/loans/${loan.id}`,
  });
  return toLoanDetail(store, loan, user.id);
}

export function decideRenewal(user: DbUser, loanId: string, approve: boolean): LoanDetail {
  const store = db();
  const loan = findLoan(store, loanId);
  if (loan.owner_id !== user.id) throw new AppError("RENEW_003");
  if (loan.status !== "active" || loan.renewal_status !== "requested") throw new AppError("RENEW_002");
  if (approve) {
    if (!loan.due_date) throw new AppError("RENEW_002");
    loan.due_date = new Date(
      new Date(loan.due_date).getTime() + store.settings.renewal_days * 86_400_000,
    ).toISOString();
    loan.renewal_count += 1;
    loan.renewal_status = "approved";
    addEvent(store, loan.id, "renewal_approved", "تمدید تأیید شد", user.id);
  } else {
    loan.renewal_status = "rejected";
    addEvent(store, loan.id, "renewal_rejected", "درخواست تمدید رد شد", user.id);
  }
  addNotification(store, {
    userId: loan.borrower_id,
    type: "renewal",
    title: approve ? "تمدید تأیید شد" : "تمدید رد شد",
    body: approve
      ? `موعد بازگشت «${findBook(store, loan.book_id).title}» ${store.settings.renewal_days} روز تمدید شد.`
      : `درخواست تمدید «${findBook(store, loan.book_id).title}» پذیرفته نشد.`,
    target: `/loans/${loan.id}`,
  });
  return toLoanDetail(store, loan, user.id);
}

export function setPhoneShare(
  user: DbUser,
  loanId: string,
  shared: boolean,
): { shared: boolean; my_phone_shared: boolean; counterparty_phone: string | null } {
  const store = db();
  const loan = findLoan(store, loanId);
  if (!isParticipant(loan, user.id)) throw new AppError("NOT_FOUND_001");
  if (TERMINAL.includes(loan.status)) throw new AppError("REQ_005");
  const ids = new Set(loan.shared_phone_ids);
  ids.delete(user.id);
  if (shared) ids.add(user.id);
  loan.shared_phone_ids = [...ids];
  const otherId = loan.owner_id === user.id ? loan.borrower_id : loan.owner_id;
  const other = findUser(store, otherId);
  addEvent(
    store,
    loan.id,
    shared ? "phone_shared" : "phone_unshared",
    shared ? "شمارهٔ تماس با طرف مقابل به اشتراک گذاشته شد" : "اشتراک شمارهٔ تماس لغو شد",
    user.id,
  );
  return {
    shared,
    my_phone_shared: shared,
    counterparty_phone: ids.has(other.id) ? other.phone : null,
  };
}

export function createRating(
  user: DbUser,
  loanId: string,
  stars: number,
  comment: string | null,
): Rating {
  const store = db();
  const loan = findLoan(store, loanId);
  if (!isParticipant(loan, user.id)) throw new AppError("NOT_FOUND_001");
  if (loan.status !== "completed") throw new AppError("RATE_001");
  if (!loan.returned_at) throw new AppError("RATE_001");
  if (Date.now() - new Date(loan.returned_at).getTime() > store.settings.rating_window_days * 86_400_000) {
    throw new AppError("RATE_003");
  }
  if (store.ratings.some((r) => r.loan_id === loan.id && r.rater_id === user.id)) {
    throw new AppError("RATE_002");
  }
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    throw new AppError("VALIDATION_001", { field: "stars" });
  }
  if (comment !== null && (comment.length < 3 || comment.length > 500)) {
    throw new AppError("RATE_004");
  }
  const otherId = loan.owner_id === user.id ? loan.borrower_id : loan.owner_id;
  const rating = {
    id: newId("rt"),
    loan_id: loan.id,
    rater_id: user.id,
    ratee_id: otherId,
    stars,
    comment: comment?.trim() || null,
    created_at: nowIso(),
    hidden: false,
  };
  store.ratings.push(rating);
  addNotification(store, {
    userId: otherId,
    type: "rating",
    title: "امتیاز تازه دریافت کردید",
    body: `${user.display_name} به امانت شما ${stars} از ۵ امتیاز داد.`,
    target: `/users/${otherId}`,
  });
  return {
    id: rating.id,
    stars: rating.stars,
    comment: rating.comment,
    rater_name: user.display_name,
    created_at: rating.created_at,
  };
}
