import { AppError } from "@/lib/errors";
import type {
  Availability,
  BookCardItem,
  BookDetail,
  BookImage,
  City,
  CounterpartySummary,
  UserMe,
  UserPublic,
  UserStats,
} from "@/lib/types";
import { newId, type Db, type DbBook, type DbLoan, type DbUser } from "./db";
import { getDb } from "./db";

export const HOUR = 3600_000;
export const DAY = 24 * HOUR;

export function nowIso(): string {
  return new Date().toISOString();
}

export function db(): Db {
  return getDb();
}

export function findUser(store: Db, userId: string): DbUser {
  const user = store.users.find((u) => u.id === userId);
  if (!user) throw new AppError("NOT_FOUND_001");
  return user;
}

export function findBook(store: Db, bookId: string): DbBook {
  const book = store.books.find((b) => b.id === bookId);
  if (!book) throw new AppError("BOOK_007");
  return book;
}

export function findLoan(store: Db, loanId: string): DbLoan {
  const loan = store.loans.find((l) => l.id === loanId);
  if (!loan) throw new AppError("NOT_FOUND_001");
  return loan;
}

export function cityOf(store: Db, cityId: number): City {
  const city = store.cities.find((c) => c.id === cityId) ?? store.cities[0];
  return { id: city.id, name_fa: city.name_fa };
}

export function maskPhone(phone: string): string {
  if (phone.length < 7) return "—";
  return `${phone.slice(0, 4)}***${phone.slice(-3)}`;
}

export function isParticipant(loan: DbLoan, userId: string): boolean {
  return loan.owner_id === userId || loan.borrower_id === userId;
}

export function isActiveStatus(loanStatus: DbLoan["status"]): boolean {
  return (
    loanStatus === "awaiting_payment" ||
    loanStatus === "awaiting_handover" ||
    loanStatus === "active"
  );
}

export function computedStats(store: Db, userId: string): UserStats {
  const loans = store.loans.filter(
    (l) => isParticipant(l, userId) && l.status === "completed",
  );
  const onTime = loans.filter(
    (l) => l.returned_at && l.due_date && new Date(l.returned_at) <= new Date(l.due_date),
  ).length;
  const compensated = store.disputes.filter((d) => {
    const loan = store.loans.find((l) => l.id === d.loan_id);
    return (
      loan &&
      isParticipant(loan, userId) &&
      d.status === "resolved_compensated" &&
      (d.type === "damage" || d.type === "loss")
    );
  });
  const ratings = store.ratings.filter((r) => r.ratee_id === userId && !r.hidden);
  const total = ratings.reduce((sum, r) => sum + r.stars, 0);
  return {
    completed_loans: loans.length,
    on_time_returns: onTime,
    late_returns: loans.length - onTime,
    damages: compensated.filter((d) => d.type === "damage").length,
    lost: compensated.filter((d) => d.type === "loss").length,
    avg_rating: ratings.length ? Math.round((total / ratings.length) * 10) / 10 : null,
    rating_count: ratings.length,
  };
}

export function toUserPublic(store: Db, user: DbUser): UserPublic {
  return {
    id: user.id,
    display_name: user.display_name,
    avatar_url: user.avatar_url,
    city: cityOf(store, user.city_id),
    joined_at: user.joined_at,
    stats: computedStats(store, user.id),
  };
}

export function toUserMe(store: Db, user: DbUser): UserMe {
  return {
    ...toUserPublic(store, user),
    phone: user.phone,
    bio: user.bio,
    status: user.status,
  };
}

export function toCounterparty(store: Db, userId: string): CounterpartySummary {
  const user = findUser(store, userId);
  const stats = computedStats(store, user.id);
  return {
    id: user.id,
    display_name: user.display_name,
    avatar_url: user.avatar_url,
    avg_rating: stats.avg_rating,
    city: cityOf(store, user.city_id),
  };
}

export function activeLoanForBook(store: Db, bookId: string): DbLoan | undefined {
  return store.loans.find((l) => l.book_id === bookId && isActiveStatus(l.status));
}

export function bookAvailability(store: Db, book: DbBook): Availability {
  if (book.status === "paused") return "paused";
  if (book.status === "hidden" || book.status === "removed") return "removed";
  const loan = activeLoanForBook(store, book.id);
  if (!loan) return "available";
  if (loan.status === "awaiting_payment") return "awaiting_payment";
  return "on_loan";
}

export function coverOf(book: DbBook): string | null {
  const sorted = [...book.images].sort((a, b) => a.sort_order - b.sort_order);
  return sorted[0]?.url ?? null;
}

export function toBookCard(store: Db, book: DbBook): BookCardItem {
  const owner = findUser(store, book.owner_id);
  const ownerStats = computedStats(store, owner.id);
  const category = store.categories.find((c) => c.id === book.category_id) ?? null;
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    cover_url: coverOf(book),
    condition: book.condition,
    city: cityOf(store, book.city_id),
    category: category ? { id: category.id, name_fa: category.name_fa } : null,
    duration_days: book.duration_days,
    owner: {
      id: owner.id,
      display_name: owner.display_name,
      avg_rating: ownerStats.avg_rating,
      avatar_url: owner.avatar_url,
    },
    availability: bookAvailability(store, book),
    created_at: book.created_at,
  };
}

export function toBookImages(book: DbBook): BookImage[] {
  return [...book.images]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((img, index) => ({
      id: img.id,
      url: img.url,
      is_cover: index === 0,
      sort_order: img.sort_order,
    }));
}

export function toBookDetail(store: Db, book: DbBook, viewerId: string | null): BookDetail {
  const owner = findUser(store, book.owner_id);
  const card = toBookCard(store, book);
  const similar = store.books
    .filter(
      (b) =>
        b.id !== book.id &&
        b.status === "active" &&
        b.category_id !== null &&
        b.category_id === book.category_id,
    )
    .slice(0, 3)
    .map((b) => ({
      id: b.id,
      title: b.title,
      author: b.author,
      cover_url: coverOf(b),
      availability: bookAvailability(store, b),
    }));
  const mine =
    viewerId === null
      ? undefined
      : store.requests.find(
          (r) =>
            r.book_id === book.id &&
            r.borrower_id === viewerId &&
            r.status === "pending",
        );
  const active = activeLoanForBook(store, book.id);
  return {
    ...card,
    description: book.description,
    translator: book.translator,
    publisher: book.publisher,
    isbn: book.isbn,
    images: toBookImages(book),
    category_id: book.category_id,
    city_id: book.city_id,
    owner_public: toUserPublic(store, owner),
    is_owner: viewerId === book.owner_id,
    my_pending_request: mine ? { id: mine.id, status: mine.status } : null,
    similar,
    status: book.status,
    estimated_value_irr: book.estimated_value_irr,
    active_loan_id: active?.id ?? null,
  };
}

export function paginate<T>(
  items: T[],
  page: number,
  limit: number,
): { data: T[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  const safePage = Math.max(1, Math.floor(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Math.floor(limit) || 12));
  const start = (safePage - 1) * safeLimit;
  const data = items.slice(start, start + safeLimit);
  return {
    data,
    meta: {
      page: safePage,
      limit: safeLimit,
      total: items.length,
      has_next: start + safeLimit < items.length,
    },
  };
}

export function addNotification(
  store: Db,
  input: {
    userId: string;
    type: string;
    title: string;
    body: string;
    target: string | null;
    createdAt?: string;
  },
): void {
  store.notifications.unshift({
    id: newId("n"),
    user_id: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    target: input.target,
    read: false,
    created_at: input.createdAt ?? nowIso(),
  });
}

export function addEvent(
  store: Db,
  loanId: string,
  type: string,
  title: string,
  actorId: string | null,
): void {
  store.loanEvents.push({
    id: newId("le"),
    loan_id: loanId,
    type,
    title,
    actor_id: actorId,
    created_at: nowIso(),
  });
}

export function addSms(
  store: Db,
  type: "otp" | "handover" | "return" | "other",
  phone: string,
  status: "sent" | "failed" = "sent",
  errorCategory: string | null = null,
): void {
  store.sms.push({
    id: newId("s"),
    type,
    status,
    phone,
    provider_ref: status === "sent" ? `MP-${Math.floor(10000 + Math.random() * 89999)}` : "—",
    error_category: errorCategory,
    created_at: nowIso(),
  });
}

export function runJobs(store: Db): void {
  const now = Date.now();
  if (store.lastJobsAt && now - store.lastJobsAt < 5000) return;
  store.lastJobsAt = now;
  const nowStr = nowIso();
  for (const request of store.requests) {
    if (request.status === "pending" && new Date(request.expires_at).getTime() <= now) {
      request.status = "expired";
      request.responded_at = nowStr;
    }
  }
  for (const loan of store.loans) {
    if (
      loan.status === "awaiting_payment" &&
      loan.payment_deadline_at &&
      new Date(loan.payment_deadline_at).getTime() <= now
    ) {
      const payment = store.payments.find((p) => p.id === loan.payment_id);
      if (!payment || payment.status !== "paid") {
        loan.status = "expired";
        if (payment && payment.status === "pending") {
          payment.status = "failed";
          payment.failed_at = nowStr;
        }
        addEvent(store, loan.id, "expired", "مهلت پرداخت پایان یافت و امانت منقضی شد", null);
      }
    }
  }
}

export function assertProfileComplete(user: DbUser): void {
  if (user.status === "pending_profile" || !user.display_name.trim()) {
    throw new AppError("PROFILE_001");
  }
}

export function isValidImageUrl(url: string): boolean {
  if (url.startsWith("data:image/jpeg;base64,") || url.startsWith("data:image/png;base64,") || url.startsWith("data:image/webp;base64,")) {
    return url.length < 7_000_000;
  }
  return /^https?:\/\/\S+$/.test(url);
}
