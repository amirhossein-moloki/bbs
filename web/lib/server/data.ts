import { cookies } from "next/headers";
import { AppError } from "@/lib/errors";
import { apiServer, isMockMode, ServerApiError } from "@/lib/server/api";
import {
  ACCESS_COOKIE,
  ADMIN_ACCESS_COOKIE,
  requireAdminSession,
  requireUserSession,
  resolveUserSession,
} from "@/server/mock/auth";
import * as mockAdmin from "@/server/mock/admin";
import * as mockCatalog from "@/server/mock/catalog";
import * as mockLending from "@/server/mock/lending";
import * as mockSocial from "@/server/mock/social";
import type {
  AdminAccount,
  AdminAccountSummary,
  AdminUserDetail,
  AdminUserRow,
  Availability,
  BookCardItem,
  BookDetail,
  BookStatus,
  Category,
  City,
  ConversationDetail,
  ConversationListItem,
  CounterpartySummary,
  LoanActionKey,
  LoanDetail,
  LoanListItem,
  Message,
  NotificationItem,
  Paginated,
  PaymentStatus,
  PublicProfile,
  RefundStatus,
  RequestDetail,
  RequestItem,
  RequestStatus,
  UserMe,
  UserStats,
} from "@/lib/types";

interface ApiCity {
  id: number;
  name_fa: string;
}

interface ApiOwnerCard {
  id: string;
  display_name: string;
  avatar_url: string | null;
  avg_rating: number | null;
  rating_count: number;
}

interface ApiBookCard {
  id: string;
  title: string;
  author: string;
  cover_url: string | null;
  condition: BookCardItem["condition"];
  city: ApiCity | null;
  duration_days: number;
  owner: ApiOwnerCard;
  availability: Availability;
  created_at: string;
}

interface ApiImage {
  id: string;
  url: string;
  is_cover: boolean;
  sort_order: number;
}

interface ApiBookDetail {
  id: string;
  owner_id: string;
  title: string;
  author: string;
  translator: string | null;
  publisher: string | null;
  isbn: string | null;
  category: { id: number; name_fa: string; slug: string } | null;
  city: ApiCity | null;
  condition: BookCardItem["condition"];
  description: string | null;
  estimated_value_irr: number | null;
  duration_days: number;
  status: BookStatus;
  availability: Availability;
  active_loan_id: string | null;
  images: ApiImage[];
  owner: {
    id: string;
    display_name: string;
    avatar_url: string | null;
    city: ApiCity | null;
    joined_at: string;
    bio: string | null;
    stats: {
      completed_loans: number;
      on_time_returns: number;
      late_returns: number;
      avg_rating: number | null;
      rating_count: number;
    };
  };
  is_owner: boolean;
  my_pending_request_id: string | null;
  similar: ApiBookCard[];
  created_at: string;
  updated_at: string;
}

interface ApiMyBookCard extends ApiBookCard {
  status: BookStatus;
}

interface ApiStats {
  completed_loans: number;
  on_time_returns: number;
  late_returns: number;
  damages: number;
  lost: number;
  avg_rating: number | null;
  rating_count: number;
}

interface ApiProfile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  city: ApiCity | null;
  joined_at: string;
  bio: string | null;
  stats: ApiStats;
  ratings: {
    stars: number;
    comment: string | null;
    rater_name: string;
    created_at: string;
  }[];
}

interface ApiRequestItem {
  id: string;
  status: RequestStatus;
  role: "owner" | "borrower";
  created_at: string;
  expires_at: string;
  book: {
    id: string;
    title: string;
    author: string;
    cover_url: string | null;
  } | null;
  counterparty: {
    id: string;
    display_name: string;
    avatar_url: string | null;
    city: string | null;
  } | null;
  conversation_id: string | null;
  loan_id: string | null;
}

interface ApiLoanBook {
  id: string;
  title: string;
  author: string;
  cover_url: string | null;
}

interface ApiLoanCounterparty {
  id: string;
  display_name: string;
  avatar_url: string | null;
  city: string | null;
}

interface ApiLoanListItem {
  id: string;
  status: LoanListItem["status"];
  role: "owner" | "borrower";
  book: ApiLoanBook;
  counterparty: ApiLoanCounterparty;
  due_date: string | null;
  overdue_days: number | null;
  next_action: string;
  created_at: string;
}

interface ApiLoanPayment {
  amount_irr: number;
  fund_share_irr: number;
  platform_share_irr: number;
  status: string;
  deadline_at: string | null;
  paid_at: string | null;
  reference: string | null;
}

interface ApiLoanCode {
  kind: "handover" | "return";
  sent: boolean;
  sent_at: string | null;
  expires_at: string | null;
  attempts_left: number;
  locked: boolean;
  sent_to: "borrower" | "owner";
  cooldown_ends_at: string | null;
  resends_used: number;
}

interface ApiLoanEvent {
  id: number;
  type: string;
  title: string;
  actor: "me" | "counterparty" | "system";
  created_at: string;
}

interface ApiLoanDetail {
  id: string;
  status: LoanListItem["status"];
  role: "owner" | "borrower";
  book: ApiLoanBook;
  counterparty: ApiLoanCounterparty;
  counterparty_phone: string | null;
  my_phone_shared: boolean;
  payment: ApiLoanPayment;
  refund_status: string;
  due_date: string | null;
  overdue_days: number | null;
  handover_at: string | null;
  returned_at: string | null;
  renewal_status: LoanDetail["renewal_status"];
  renewal_count: number;
  can_request_renewal: boolean;
  code: ApiLoanCode | null;
  events: ApiLoanEvent[];
  actions: string[];
  my_rating_submitted: boolean;
  can_rate: boolean;
  can_create_dispute: boolean;
  conversation_id?: string | null;
  next_action: string;
  created_at: string;
}

interface ApiConversationItem {
  conversation_id: string;
  request_id: string;
  loan_id: string | null;
  counterparty: { id: string; display_name: string; avatar_url: string | null };
  book: { id: string; title: string };
  last_message: string | null;
  unread_count: number;
  updated_at: string;
}

interface ApiConversationDetail {
  conversation_id: string;
  request_id: string;
  loan_id: string | null;
  counterparty: { id: string; display_name: string; avatar_url: string | null };
  book: { id: string; title: string };
  writable: boolean;
  closed_reason: string | null;
}

interface ApiMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  body?: string;
  hidden: boolean;
  created_at: string;
}

interface ApiNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

interface PageMeta {
  page: number;
  limit: number;
  total: number;
  has_next: boolean;
}

interface ApiPage<T> {
  data: T[];
  meta: PageMeta;
}

interface ApiList<T> {
  data: T[];
}

const UNKNOWN_CITY: City = { id: 0, name_fa: "—" };

function query(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

function emptyStats(): UserStats {
  return {
    completed_loans: 0,
    on_time_returns: 0,
    late_returns: 0,
    damages: 0,
    lost: 0,
    avg_rating: null,
    rating_count: 0,
  };
}

function toCard(card: ApiBookCard): BookCardItem {
  return {
    id: card.id,
    title: card.title,
    author: card.author,
    cover_url: card.cover_url,
    condition: card.condition,
    city: card.city ?? UNKNOWN_CITY,
    category: null,
    duration_days: card.duration_days,
    owner: {
      id: card.owner.id,
      display_name: card.owner.display_name,
      avatar_url: card.owner.avatar_url,
      avg_rating: card.owner.avg_rating,
    },
    availability: card.availability,
    created_at: card.created_at,
  };
}

function toBookDetail(book: ApiBookDetail): BookDetail {
  const cover = book.images.find((image) => image.is_cover) ?? book.images[0];
  return {
    ...toCard({
      ...book,
      cover_url: cover?.url ?? null,
      owner: {
        id: book.owner.id,
        display_name: book.owner.display_name,
        avatar_url: book.owner.avatar_url,
        avg_rating: book.owner.stats.avg_rating,
        rating_count: book.owner.stats.rating_count,
      },
    }),
    description: book.description,
    translator: book.translator,
    publisher: book.publisher,
    isbn: book.isbn,
    images: book.images,
    category: book.category
      ? { id: book.category.id, name_fa: book.category.name_fa }
      : null,
    category_id: book.category?.id ?? null,
    city_id: book.city?.id ?? 0,
    owner_public: {
      id: book.owner.id,
      display_name: book.owner.display_name,
      avatar_url: book.owner.avatar_url,
      city: book.owner.city ?? UNKNOWN_CITY,
      joined_at: book.owner.joined_at,
      stats: {
        ...emptyStats(),
        completed_loans: book.owner.stats.completed_loans,
        on_time_returns: book.owner.stats.on_time_returns,
        late_returns: book.owner.stats.late_returns,
        avg_rating: book.owner.stats.avg_rating,
        rating_count: book.owner.stats.rating_count,
      },
    },
    is_owner: book.is_owner,
    my_pending_request: book.my_pending_request_id
      ? { id: book.my_pending_request_id, status: "pending" }
      : null,
    similar: book.similar.map((item) => ({
      id: item.id,
      title: item.title,
      author: item.author,
      cover_url: item.cover_url,
      availability: item.availability,
    })),
    status: book.status,
    estimated_value_irr: book.estimated_value_irr,
    active_loan_id: book.active_loan_id,
  };
}

function toRequestItem(item: ApiRequestItem): RequestItem {
  const counterparty = item.counterparty;
  return {
    id: item.id,
    book: item.book ?? { id: "", title: "کتاب", author: "", cover_url: null },
    counterparty: {
      id: counterparty?.id ?? "",
      display_name: counterparty?.display_name ?? "کاربر",
      avatar_url: counterparty?.avatar_url ?? null,
      avg_rating: null,
      city: counterparty?.city ? { id: 0, name_fa: counterparty.city } : UNKNOWN_CITY,
    },
    status: item.status,
    created_at: item.created_at,
    expires_at: item.expires_at,
    loan_id: item.loan_id,
    conversation_id: item.conversation_id ?? "",
    role: item.role,
  };
}

function toLoanCounterparty(item: ApiLoanCounterparty): CounterpartySummary {
  return {
    id: item.id,
    display_name: item.display_name,
    avatar_url: item.avatar_url,
    avg_rating: null,
    city: item.city ? { id: 0, name_fa: item.city } : UNKNOWN_CITY,
  };
}

const M4_ACTIONS = new Set(["dispute"]);

function toPaymentStatus(raw: string): PaymentStatus {
  if (raw === "paid" || raw === "pending" || raw === "refunded") return raw;
  return "failed";
}

function toRefundStatus(raw: string): RefundStatus {
  if (raw === "processing" || raw === "refunded" || raw === "failed") return raw;
  return raw === "none" ? "none" : "failed";
}

function toLoanItem(item: ApiLoanListItem): LoanListItem {
  return {
    id: item.id,
    book: item.book,
    counterparty: toLoanCounterparty(item.counterparty),
    role: item.role,
    status: item.status,
    due_date: item.due_date,
    overdue_days: item.overdue_days ?? 0,
    next_action: item.next_action || null,
    created_at: item.created_at,
  };
}

function toMessage(item: ApiMessage, viewerId: string | null): Message {
  return {
    id: item.id,
    conversation_id: item.conversation_id,
    sender_id: item.sender_id,
    body: item.hidden ? "این پیام توسط مدیر پنهان شده است." : (item.body ?? ""),
    hidden: item.hidden,
    created_at: item.created_at,
    mine: Boolean(viewerId) && item.sender_id === viewerId,
  };
}

async function fromMock<T>(fn: () => T | Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof AppError) {
      throw new ServerApiError(error.status, error.code, error.message);
    }
    throw error;
  }
}

async function mockViewerOrNull() {
  try {
    const at = (await cookies()).get(ACCESS_COOKIE)?.value;
    return resolveUserSession(at);
  } catch {
    return null;
  }
}

async function requireMockViewer() {
  const at = (await cookies()).get(ACCESS_COOKIE)?.value;
  return requireUserSession(at);
}

async function requireMockAdmin() {
  const adminAt = (await cookies()).get(ADMIN_ACCESS_COOKIE)?.value;
  return requireAdminSession(adminAt);
}

export async function listCities(): Promise<City[]> {
  if (isMockMode()) return fromMock(() => mockCatalog.listCities());
  return (await apiServer<ApiList<ApiCity>>("/cities")).data;
}

export async function listCategories(): Promise<Category[]> {
  if (isMockMode()) return fromMock(() => mockCatalog.listCategories());
  return (await apiServer<ApiList<Category>>("/categories")).data;
}

export async function getPublicSettings(): Promise<{
  participation_amount_irr: number;
  payment_deadline_hours: number;
  active_loans_limit: number;
  renewal_days: number;
  dispute_window_days: number;
  rating_window_days: number;
  max_book_images: number;
  max_active_listings: number;
}> {
  if (isMockMode()) return fromMock(() => mockCatalog.getPublicSettings());
  return apiServer("/settings/public");
}

export async function getMe(): Promise<UserMe> {
  if (isMockMode()) return fromMock(async () => mockCatalog.getMe(await requireMockViewer()));
  const me = await apiServer<Omit<UserMe, "city"> & { city: ApiCity | null }>("/me");
  return { ...me, city: me.city ?? UNKNOWN_CITY };
}

export async function listPublicBooks(bookQuery: {
  q?: string;
  city_id?: number;
  category_id?: number;
  condition?: string;
  availability?: string;
  sort?: string;
  page?: number;
  limit?: number;
}): Promise<Paginated<BookCardItem>> {
  if (isMockMode()) return fromMock(() => mockCatalog.listPublicBooks(bookQuery));
  const result = await apiServer<ApiPage<ApiBookCard>>(
    `/books${query({
      q: bookQuery.q,
      city_id: bookQuery.city_id,
      category_id: bookQuery.category_id,
      condition: bookQuery.condition,
      availability: bookQuery.availability ?? "available",
      sort: bookQuery.sort,
      page: bookQuery.page ?? 1,
      limit: bookQuery.limit ?? 12,
    })}`,
  );
  return { data: result.data.map(toCard), meta: result.meta };
}

export async function listMyBooks(
  status: BookStatus,
  limit = 50,
): Promise<Paginated<BookCardItem>> {
  if (isMockMode()) {
    return fromMock(async () =>
      mockCatalog.listMyBooks(await requireMockViewer(), { status, limit }),
    );
  }
  const result = await apiServer<ApiPage<ApiMyBookCard>>(
    `/me/books${query({ status, limit })}`,
  );
  return { data: result.data.map(toCard), meta: result.meta };
}

export async function getBookDetail(id: string): Promise<BookDetail> {
  if (isMockMode()) {
    return fromMock(async () =>
      mockCatalog.getBookDetail(id, (await mockViewerOrNull())?.id ?? null),
    );
  }
  return toBookDetail(await apiServer<ApiBookDetail>(`/books/${id}`));
}

export async function getPublicProfile(id: string): Promise<PublicProfile> {
  if (isMockMode()) return fromMock(() => mockCatalog.getPublicProfile(id));
  const [profile, listings] = await Promise.all([
    apiServer<ApiProfile>(`/users/${id}`),
    apiServer<ApiPage<ApiBookCard>>(
      `/books${query({ owner_id: id, availability: "all", limit: 12 })}`,
    ),
  ]);
  return {
    id: profile.id,
    display_name: profile.display_name,
    avatar_url: profile.avatar_url,
    city: profile.city ?? UNKNOWN_CITY,
    joined_at: profile.joined_at,
    stats: profile.stats,
    ratings: profile.ratings.map((rating, index) => ({
      id: `${profile.id}-${index}-${rating.created_at}`,
      stars: rating.stars,
      comment: rating.comment,
      rater_name: rating.rater_name,
      created_at: rating.created_at,
    })),
    listings: listings.data.map(toCard),
  };
}

export async function listRequests(options: {
  direction: "incoming" | "outgoing";
  status?: string;
  page?: number;
  limit?: number;
}): Promise<Paginated<RequestItem>> {
  if (isMockMode()) {
    return fromMock(async () =>
      mockLending.listRequests(await requireMockViewer(), options),
    );
  }
  const path =
    options.direction === "incoming" ? "/me/incoming-requests" : "/me/requests";
  const result = await apiServer<ApiPage<ApiRequestItem>>(
    `${path}${query({ status: options.status, page: options.page, limit: options.limit ?? 50 })}`,
  );
  return { data: result.data.map(toRequestItem), meta: result.meta };
}

export async function getRequestDetail(id: string): Promise<RequestDetail> {
  if (isMockMode()) {
    return fromMock(async () =>
      mockLending.getRequestDetail(await requireMockViewer(), id),
    );
  }
  const item = await apiServer<ApiRequestItem>(`/requests/${id}`);
  const base = toRequestItem(item);
  let stats = emptyStats();
  if (base.counterparty.id) {
    try {
      const profile = await apiServer<ApiProfile>(`/users/${base.counterparty.id}`);
      stats = profile.stats;
      base.counterparty.avg_rating = profile.stats.avg_rating;
      if (profile.city) base.counterparty.city = profile.city;
    } catch {
      // Counterparty may have been anonymized; keep zeroed stats.
    }
  }
  return {
    ...base,
    counterparty_stats: stats,
    can_accept: base.role === "owner" && base.status === "pending",
    can_reject: base.role === "owner" && base.status === "pending",
    can_cancel: base.role === "borrower" && base.status === "pending",
  };
}

export async function listLoans(options: {
  role?: "owner" | "borrower";
  status?: string;
  page?: number;
  limit?: number;
}): Promise<Paginated<LoanListItem>> {
  if (isMockMode()) {
    return fromMock(async () =>
      mockLending.listLoans(await requireMockViewer(), options),
    );
  }
  const result = await apiServer<ApiPage<ApiLoanListItem>>(
    `/me/loans${query({
      role: options.role,
      status: options.status,
      page: options.page ?? 1,
      limit: options.limit ?? 20,
    })}`,
  );
  return { data: result.data.map(toLoanItem), meta: result.meta };
}

export async function getLoanDetail(id: string): Promise<LoanDetail> {
  if (isMockMode()) {
    return fromMock(async () =>
      mockLending.getLoanDetail(await requireMockViewer(), id),
    );
  }
  const loan = await apiServer<ApiLoanDetail>(`/loans/${id}`);
  return {
    id: loan.id,
    status: loan.status,
    role: loan.role,
    book: loan.book,
    counterparty: toLoanCounterparty(loan.counterparty),
    counterparty_phone: loan.counterparty_phone,
    my_phone_shared: loan.my_phone_shared,
    payment: {
      amount_irr: loan.payment.amount_irr,
      fund_share_irr: loan.payment.fund_share_irr,
      platform_share_irr: loan.payment.platform_share_irr,
      status: toPaymentStatus(loan.payment.status),
      deadline_at: loan.payment.deadline_at,
      paid_at: loan.payment.paid_at,
      reference: loan.payment.reference,
    },
    refund_status: toRefundStatus(loan.refund_status),
    due_date: loan.due_date,
    overdue_days: loan.overdue_days ?? 0,
    handover_at: loan.handover_at,
    returned_at: loan.returned_at,
    renewal_status: loan.renewal_status,
    renewal_count: loan.renewal_count,
    can_request_renewal: loan.can_request_renewal,
    code: loan.code,
    events: loan.events.map((event) => ({
      id: String(event.id),
      type: event.type,
      title: event.title,
      actor: event.actor,
      created_at: event.created_at,
    })),
    // Disputes API ships later in M4; keep that entry point hidden until then.
    actions: loan.actions.filter(
      (action): action is LoanActionKey => !M4_ACTIONS.has(action),
    ),
    my_rating_submitted: loan.my_rating_submitted,
    can_rate: loan.can_rate,
    dispute: null,
    can_create_dispute: false,
    conversation_id: loan.conversation_id ?? null,
    next_action: loan.next_action || null,
    created_at: loan.created_at,
  };
}

export async function listConversations(): Promise<ConversationListItem[]> {
  if (isMockMode()) {
    return fromMock(async () =>
      mockSocial.listConversations(await requireMockViewer()),
    );
  }
  const result = await apiServer<ApiPage<ApiConversationItem>>(
    `/conversations${query({ limit: 50 })}`,
  );
  return result.data.map((item) => ({
    id: item.conversation_id,
    counterparty: {
      id: item.counterparty.id,
      display_name: item.counterparty.display_name,
      avatar_url: item.counterparty.avatar_url,
      avg_rating: null,
      city: UNKNOWN_CITY,
    },
    book_title: item.book.title,
    request_id: item.request_id,
    loan_id: item.loan_id,
    last_message: item.last_message ?? "",
    unread_count: item.unread_count,
    updated_at: item.updated_at,
    writable: true,
  }));
}

export async function getConversation(
  id: string,
  viewerId: string,
): Promise<ConversationDetail> {
  if (isMockMode()) {
    return fromMock(async () =>
      mockSocial.getConversation(await requireMockViewer(), id),
    );
  }
  const [detail, messages] = await Promise.all([
    apiServer<ApiConversationDetail>(`/conversations/${id}`),
    apiServer<ApiList<ApiMessage>>(`/conversations/${id}/messages?limit=80`),
  ]);
  return {
    id: detail.conversation_id,
    counterparty: {
      id: detail.counterparty.id,
      display_name: detail.counterparty.display_name,
      avatar_url: detail.counterparty.avatar_url,
      avg_rating: null,
      city: UNKNOWN_CITY,
    },
    book_title: detail.book.title,
    request_id: detail.request_id,
    loan_id: detail.loan_id,
    writable: detail.writable,
    closed_reason: detail.closed_reason,
    messages: messages.data.map((item) => toMessage(item, viewerId)),
    has_more: false,
  };
}

export function toMessages(items: ApiMessage[], viewerId: string | null): Message[] {
  return items.map((item) => toMessage(item, viewerId));
}

export async function listNotifications(options: {
  unread?: string;
  page?: number;
  limit?: number;
}): Promise<Paginated<NotificationItem>> {
  if (isMockMode()) {
    return fromMock(async () =>
      mockSocial.listNotifications(await requireMockViewer(), options),
    );
  }
  const result = await apiServer<ApiPage<ApiNotification>>(
    `/notifications${query({
      unread: options.unread,
      page: options.page,
      limit: options.limit ?? 50,
    })}`,
  );
  return {
    data: result.data.map((item) => {
      const requestId = item.data.request_id;
      const loanId = item.data.loan_id;
      const target =
        typeof requestId === "string"
          ? `/requests/${requestId}`
          : typeof loanId === "string"
            ? `/loans/${loanId}`
            : null;
      return {
        id: item.id,
        type: item.type as NotificationItem["type"],
        title: item.title,
        body: item.body,
        created_at: item.created_at,
        read: Boolean(item.read_at),
        target,
      };
    }),
    meta: result.meta,
  };
}

export async function unreadCount(): Promise<number> {
  if (isMockMode()) {
    return fromMock(async () => mockSocial.unreadCount(await requireMockViewer()));
  }
  const result = await apiServer<{ count: number }>("/notifications/unread-count");
  return result.count;
}

interface ApiAdminUserRow {
  id: string;
  display_name: string;
  phone_masked: string;
  city: ApiCity | null;
  status: AdminUserRow["status"];
  joined_at: string;
  loans_count: number;
  admin_account?: AdminAccountSummary | null;
}

interface ApiAdminUserDetail extends ApiAdminUserRow {
  phone: string;
  bio: string | null;
  suspended_reason?: string | null;
  stats: UserStats;
  loans: AdminUserDetail["loans"];
  disputes: AdminUserDetail["disputes"];
}

export async function listAdminAccounts(options: {
  q?: string;
  role?: string;
  is_active?: string;
  page?: number;
  limit?: number;
}): Promise<Paginated<AdminAccount>> {
  if (isMockMode()) {
    return fromMock(async () =>
      mockAdmin.listAdminAccounts(await requireMockAdmin(), options),
    );
  }
  return apiServer<Paginated<AdminAccount>>(
    `/admin/admins${query({
      q: options.q,
      role: options.role && options.role !== "all" ? options.role : undefined,
      is_active: options.is_active && options.is_active !== "all" ? options.is_active : undefined,
      page: options.page ?? 1,
      limit: options.limit ?? 20,
    })}`,
  );
}

export async function listAdminUsers(options: {
  q?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<Paginated<AdminUserRow>> {
  if (isMockMode()) {
    return fromMock(async () =>
      mockAdmin.listUsers(await requireMockAdmin(), options),
    );
  }
  const result = await apiServer<ApiPage<ApiAdminUserRow>>(
    `/admin/users${query({
      q: options.q,
      status: options.status && options.status !== "all" ? options.status : undefined,
      page: options.page ?? 1,
      limit: options.limit ?? 20,
    })}`,
  );
  return {
    data: result.data.map((row) => ({
      ...row,
      city: row.city ?? UNKNOWN_CITY,
      admin_account: row.admin_account ?? null,
    })),
    meta: result.meta,
  };
}

export async function getAdminUserDetail(id: string): Promise<AdminUserDetail> {
  if (isMockMode()) {
    return fromMock(async () =>
      mockAdmin.getUserDetail(await requireMockAdmin(), id),
    );
  }
  const detail = await apiServer<ApiAdminUserDetail>(`/admin/users/${id}`);
  return {
    ...detail,
    city: detail.city ?? UNKNOWN_CITY,
    admin_account: detail.admin_account ?? null,
    suspended_reason: detail.suspended_reason ?? null,
  };
}
