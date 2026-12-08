import { AppError } from "@/lib/errors";
import type {
  ConversationDetail,
  ConversationListItem,
  DisputeDetail,
  DisputeListItem,
  DisputeStatus,
  DisputeType,
  Message,
  NotificationItem,
  NotificationType,
} from "@/lib/types";
import { newId, type Db, type DbDispute, type DbMessage, type DbUser } from "./db";
import {
  addNotification,
  db,
  findBook,
  findLoan,
  findUser,
  isParticipant,
  isValidImageUrl,
  nowIso,
  paginate,
  runJobs,
  toCounterparty,
} from "./shared";

function conversationRequest(store: Db, requestId: string) {
  return store.requests.find((r) => r.id === requestId);
}

function writableFor(store: Db, conversationId: string): { writable: boolean; reason: string | null } {
  const conv = store.conversations.find((c) => c.id === conversationId);
  if (!conv) return { writable: false, reason: "گفت‌وگو یافت نشد" };
  if (conv.loan_id) {
    const loan = store.loans.find((l) => l.id === conv.loan_id);
    if (!loan) return { writable: false, reason: "امانت یافت نشد" };
    if (loan.status === "awaiting_payment" || loan.status === "awaiting_handover" || loan.status === "active") {
      return { writable: true, reason: null };
    }
    if (loan.status === "completed") return { writable: false, reason: "این امانت تکمیل شده است" };
    if (loan.status === "cancelled") return { writable: false, reason: "این امانت لغو شده است" };
    return { writable: false, reason: "مهلت این امانت به پایان رسیده است" };
  }
  const request = conversationRequest(store, conv.request_id);
  if (!request) return { writable: false, reason: "درخواست یافت نشد" };
  if (request.status === "pending") return { writable: true, reason: null };
  if (request.status === "rejected") return { writable: false, reason: "این درخواست پذیرفته نشد" };
  if (request.status === "expired") return { writable: false, reason: "مهلت این درخواست به پایان رسیده است" };
  if (request.status === "cancelled") return { writable: false, reason: "این درخواست لغو شده است" };
  return { writable: false, reason: "این گفت‌وگو بسته شده است" };
}

function toMessage(message: DbMessage, viewerId: string): Message {
  return {
    id: message.id,
    conversation_id: message.conversation_id,
    sender_id: message.sender_id,
    body: message.body,
    hidden: message.hidden,
    created_at: message.created_at,
    mine: message.sender_id === viewerId,
  };
}

export function listConversations(user: DbUser): ConversationListItem[] {
  const store = db();
  runJobs(store);
  return store.conversations
    .filter((c) => c.owner_id === user.id || c.borrower_id === user.id)
    .map((c) => {
      const messages = store.messages
        .filter((m) => m.conversation_id === c.id && !m.hidden)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const last = messages[0];
      const otherId = c.owner_id === user.id ? c.borrower_id : c.owner_id;
      const book = findBook(store, c.book_id);
      const request = conversationRequest(store, c.request_id);
      const writable = writableFor(store, c.id).writable;
      return {
        id: c.id,
        counterparty: toCounterparty(store, otherId),
        book_title: book.title,
        request_id: c.request_id,
        loan_id: c.loan_id,
        last_message: last?.body ?? "هنوز پیامی رد و بدل نشده است.",
        unread_count: messages.filter(
          (m) => m.sender_id !== user.id && !m.read_by.includes(user.id),
        ).length,
        updated_at: last?.created_at ?? request?.created_at ?? c.created_at,
        writable,
      };
    })
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
}

export function getConversation(user: DbUser, conversationId: string): ConversationDetail {
  const store = db();
  const conv = store.conversations.find((c) => c.id === conversationId);
  if (!conv || (conv.owner_id !== user.id && conv.borrower_id !== user.id)) {
    throw new AppError("NOT_FOUND_001");
  }
  const otherId = conv.owner_id === user.id ? conv.borrower_id : conv.owner_id;
  const book = findBook(store, conv.book_id);
  const messages = store.messages
    .filter((m) => m.conversation_id === conv.id && !m.hidden)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  const state = writableFor(store, conv.id);
  return {
    id: conv.id,
    counterparty: toCounterparty(store, otherId),
    book_title: book.title,
    request_id: conv.request_id,
    loan_id: conv.loan_id,
    writable: state.writable,
    closed_reason: state.reason,
    messages: messages.slice(-80).map((m) => toMessage(m, user.id)),
    has_more: messages.length > 80,
  };
}

export function sendMessage(user: DbUser, conversationId: string, body: string): Message {
  const store = db();
  const conv = store.conversations.find((c) => c.id === conversationId);
  if (!conv || (conv.owner_id !== user.id && conv.borrower_id !== user.id)) {
    throw new AppError("NOT_FOUND_001");
  }
  if (!writableFor(store, conv.id).writable) throw new AppError("CONFLICT_001");
  const trimmed = body.trim();
  if (trimmed.length < 1 || trimmed.length > 1000) {
    throw new AppError("VALIDATION_001", { field: "body" });
  }
  const last = [...store.messages]
    .filter((m) => m.conversation_id === conv.id && m.sender_id === user.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
  if (last && Date.now() - new Date(last.created_at).getTime() < 1500) {
    throw new AppError("LIMIT_001", { retry_after_seconds: 2 });
  }
  const message: DbMessage = {
    id: newId("m"),
    conversation_id: conv.id,
    sender_id: user.id,
    body: trimmed,
    hidden: false,
    created_at: nowIso(),
    read_by: [user.id],
  };
  store.messages.push(message);
  return toMessage(message, user.id);
}

export function markConversationRead(user: DbUser, conversationId: string): void {
  const store = db();
  const conv = store.conversations.find((c) => c.id === conversationId);
  if (!conv || (conv.owner_id !== user.id && conv.borrower_id !== user.id)) {
    throw new AppError("NOT_FOUND_001");
  }
  for (const message of store.messages) {
    if (message.conversation_id === conv.id && !message.read_by.includes(user.id)) {
      message.read_by.push(user.id);
    }
  }
}

export function reportMessage(user: DbUser, messageId: string, reason: string): { reported: boolean } {
  const store = db();
  const message = store.messages.find((m) => m.id === messageId);
  if (!message) throw new AppError("NOT_FOUND_001");
  const conv = store.conversations.find((c) => c.id === message.conversation_id);
  if (!conv || (conv.owner_id !== user.id && conv.borrower_id !== user.id)) {
    throw new AppError("NOT_FOUND_001");
  }
  if (reason.trim().length < 3 || reason.length > 500) {
    throw new AppError("VALIDATION_001", { field: "reason" });
  }
  store.reports.push({
    id: newId("rep"),
    message_id: message.id,
    reporter_id: user.id,
    reason: reason.trim(),
    created_at: nowIso(),
  });
  return { reported: true };
}

export function listNotifications(
  user: DbUser,
  query: { unread?: string; page?: number; limit?: number },
): { data: NotificationItem[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  const store = db();
  runJobs(store);
  const items = store.notifications
    .filter((n) => n.user_id === user.id)
    .filter((n) => (query.unread === "true" ? !n.read : true))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map<NotificationItem>((n) => ({
      id: n.id,
      type: n.type as NotificationType,
      title: n.title,
      body: n.body,
      created_at: n.created_at,
      read: n.read,
      target: n.target,
    }));
  return paginate(items, query.page ?? 1, query.limit ?? 30);
}

export function unreadCount(user: DbUser): number {
  return db().notifications.filter((n) => n.user_id === user.id && !n.read).length;
}

export function markNotificationRead(user: DbUser, notificationId: string): void {
  const item = db().notifications.find((n) => n.id === notificationId && n.user_id === user.id);
  if (!item) throw new AppError("NOT_FOUND_001");
  item.read = true;
}

export function markAllNotificationsRead(user: DbUser): void {
  for (const item of db().notifications) {
    if (item.user_id === user.id) item.read = true;
  }
}

function toDisputeListItem(store: Db, dispute: DbDispute, viewerId: string): DisputeListItem {
  const loan = store.loans.find((l) => l.id === dispute.loan_id);
  const book = loan ? findBook(store, loan.book_id) : null;
  const otherId = loan ? (loan.owner_id === viewerId ? loan.borrower_id : loan.owner_id) : null;
  return {
    id: dispute.id,
    book_title: book?.title ?? "—",
    loan_id: dispute.loan_id,
    type: dispute.type,
    status: dispute.status,
    created_at: dispute.created_at,
    decided_at: dispute.decided_at,
    counterparty_name: otherId ? findUser(store, otherId).display_name : "—",
  };
}

export function listMyDisputes(
  user: DbUser,
  query: { status?: string; page?: number; limit?: number },
): { data: DisputeListItem[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  const store = db();
  const items = store.disputes
    .filter((d) => {
      const loan = store.loans.find((l) => l.id === d.loan_id);
      return loan && isParticipant(loan, user.id);
    })
    .filter((d) => !query.status || query.status === "all" || d.status === query.status)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((d) => toDisputeListItem(store, d, user.id));
  return paginate(items, query.page ?? 1, query.limit ?? 20);
}

export function getDisputeDetail(user: DbUser, disputeId: string): DisputeDetail {
  const store = db();
  const dispute = store.disputes.find((d) => d.id === disputeId);
  if (!dispute) throw new AppError("NOT_FOUND_001");
  const loan = findLoan(store, dispute.loan_id);
  if (!isParticipant(loan, user.id)) throw new AppError("NOT_FOUND_001");
  const book = findBook(store, loan.book_id);
  const evidence = store.evidence
    .filter((e) => e.dispute_id === dispute.id)
    .map((e) => ({ id: e.id, url: e.url, created_at: e.created_at }));
  const timeline = store.disputeEvents
    .filter((e) => e.dispute_id === dispute.id)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((e) => ({ id: e.id, title: e.title, created_at: e.created_at }));
  const open = dispute.status === "open" || dispute.status === "under_review";
  return {
    id: dispute.id,
    loan_id: loan.id,
    book_title: book.title,
    role: loan.owner_id === user.id ? "owner" : "borrower",
    type: dispute.type,
    description: dispute.description,
    status: dispute.status,
    created_at: dispute.created_at,
    updated_at: dispute.updated_at,
    decided_at: dispute.decided_at,
    decision:
      dispute.decision_outcome && dispute.decision_note
        ? {
            outcome: dispute.decision_outcome,
            note: dispute.decision_note,
            compensation_amount_irr: dispute.compensation_amount_irr,
          }
        : null,
    evidence,
    can_upload_evidence: open && evidence.length < 5,
    timeline,
  };
}

const DISPUTE_TYPES: DisputeType[] = ["damage", "loss", "other"];

export function createDispute(
  user: DbUser,
  loanId: string,
  input: { type?: string; description?: string },
): DisputeDetail {
  const store = db();
  const loan = findLoan(store, loanId);
  if (!isParticipant(loan, user.id)) throw new AppError("DISP_001");
  const type = input.type as DisputeType;
  if (!DISPUTE_TYPES.includes(type)) throw new AppError("VALIDATION_001", { field: "type" });
  const description = (input.description ?? "").trim();
  if (description.length < 20 || description.length > 1500) {
    throw new AppError("VALIDATION_001", { field: "description" });
  }
  const exists = store.disputes.some(
    (d) => d.loan_id === loan.id && (d.status === "open" || d.status === "under_review"),
  );
  if (exists) throw new AppError("DISP_003");
  if (loan.status === "active") {
    // allowed while active
  } else if (loan.status === "completed" && loan.returned_at) {
    if (Date.now() - new Date(loan.returned_at).getTime() > store.settings.dispute_window_days * 86_400_000) {
      throw new AppError("DISP_002");
    }
  } else {
    throw new AppError("DISP_002");
  }
  const dispute: DbDispute = {
    id: newId("d"),
    loan_id: loan.id,
    opened_by: user.id,
    type,
    description,
    status: "open",
    created_at: nowIso(),
    updated_at: nowIso(),
    claimed_by: null,
    decided_at: null,
    decision_outcome: null,
    decision_note: null,
    compensation_amount_irr: null,
  };
  store.disputes.push(dispute);
  store.disputeEvents.push({
    id: newId("de"),
    dispute_id: dispute.id,
    title: "اختلاف ثبت شد",
    created_at: nowIso(),
  });
  const otherId = loan.owner_id === user.id ? loan.borrower_id : loan.owner_id;
  addNotification(store, {
    userId: otherId,
    type: "dispute",
    title: "اختلاف جدید",
    body: `طرف مقابل برای امانت «${findBook(store, loan.book_id).title}» پروندهٔ اختلاف ثبت کرده است.`,
    target: `/disputes/${dispute.id}`,
  });
  return getDisputeDetail(user, dispute.id);
}

export function addDisputeEvidence(
  user: DbUser,
  disputeId: string,
  urls: string[],
): DisputeDetail {
  const store = db();
  const dispute = store.disputes.find((d) => d.id === disputeId);
  if (!dispute) throw new AppError("NOT_FOUND_001");
  const loan = findLoan(store, dispute.loan_id);
  if (!isParticipant(loan, user.id)) throw new AppError("DISP_001");
  if (dispute.status !== "open" && dispute.status !== "under_review") {
    throw new AppError("CONFLICT_001");
  }
  const current = store.evidence.filter((e) => e.dispute_id === dispute.id);
  if (urls.length < 1) throw new AppError("DISP_005");
  if (current.length + urls.length > 5) throw new AppError("DISP_005");
  for (const url of urls) {
    if (!isValidImageUrl(url)) throw new AppError("DISP_005");
    store.evidence.push({
      id: newId("ev"),
      dispute_id: dispute.id,
      url,
      created_at: nowIso(),
    });
  }
  dispute.updated_at = nowIso();
  store.disputeEvents.push({
    id: newId("de"),
    dispute_id: dispute.id,
    title: "مدرک تازه پیوست شد",
    created_at: nowIso(),
  });
  return getDisputeDetail(user, dispute.id);
}

export function findUserDispute(userId: string, disputeId: string): { id: string; status: DisputeStatus } | null {
  const store = db();
  const dispute = store.disputes.find((d) => d.id === disputeId);
  if (!dispute) return null;
  const loan = findLoan(store, dispute.loan_id);
  if (!isParticipant(loan, userId)) return null;
  return { id: dispute.id, status: dispute.status };
}
