import { AppError } from "@/lib/errors";
import type {
  BookCardItem,
  BookCondition,
  BookDetail,
  BookStatus,
  City,
  NameSuggestion,
  PublicProfile,
  Rating,
  UserMe,
  UserPublic,
  WorkSuggestion,
} from "@/lib/types";
import { newId, type DbBook, type DbUser } from "./db";
import {
  activeLoanForBook,
  bookAvailability,
  cityOf,
  computedStats,
  db,
  findBook,
  findUser,
  isValidImageUrl,
  nowIso,
  paginate,
  runJobs,
  toBookCard,
  toBookDetail,
  toUserMe,
  toUserPublic,
} from "./shared";

const CONDITIONS: BookCondition[] = ["new", "good", "fair", "damaged"];

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function normalizeIsbn(raw: string): string | null {
  let digits = raw.trim();
  digits = digits.replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)));
  digits = digits.replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
  digits = digits.replace(/[\s-]/g, "");
  if (!/^\d{10}(\d{3})?$/.test(digits)) return null;
  if (digits.length === 13) {
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3);
    if ((10 - (sum % 10)) % 10 !== Number(digits[12])) return null;
    return digits;
  }
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(digits[i]) * (10 - i);
  const check = digits[9] === "X" ? 10 : Number(digits[9]);
  if ((11 - (sum + check * 1) % 11) % 11 !== 0) return null;
  const core = `978${digits.slice(0, 9)}`;
  let sum13 = 0;
  for (let i = 0; i < 12; i++) sum13 += Number(core[i]) * (i % 2 === 0 ? 1 : 3);
  return `${core}${(10 - (sum13 % 10)) % 10}`;
}

export function suggestNames(kind: "authors" | "translators" | "publishers", q: string): NameSuggestion[] {
  const query = q.trim().toLowerCase();
  if (!query) return [];
  const store = db();
  const values =
    kind === "authors"
      ? store.books.map((b) => b.author)
      : kind === "translators"
        ? store.books.map((b) => b.translator)
        : store.books.map((b) => b.publisher);
  const seen = new Set<string>();
  const out: NameSuggestion[] = [];
  for (const value of values) {
    if (!value || !value.toLowerCase().includes(query) || seen.has(value)) continue;
    seen.add(value);
    out.push({ id: value, name: value });
    if (out.length >= 8) break;
  }
  return out;
}

export function suggestWorks(q: string): WorkSuggestion[] {
  const query = q.trim().toLowerCase();
  if (!query) return [];
  const store = db();
  const byKey = new Map<string, WorkSuggestion>();
  for (const b of store.books) {
    const key = `${b.title}|${b.author}`.toLowerCase();
    if (
      !b.title.toLowerCase().includes(query) &&
      !b.author.toLowerCase().includes(query) &&
      !(b.isbn ?? "").includes(query)
    ) {
      continue;
    }
    if (!byKey.has(key)) {
      byKey.set(key, {
        id: key,
        title: b.title,
        author: b.author,
        translator: b.translator,
        publisher: b.publisher,
        isbn: b.isbn,
      });
    }
    if (byKey.size >= 8) break;
  }
  return [...byKey.values()];
}

export function listCities(): City[] {
  return db().cities.map((c) => ({ id: c.id, name_fa: c.name_fa }));
}

export function listCategories(): { id: number; name_fa: string }[] {
  return db().categories.map((c) => ({ id: c.id, name_fa: c.name_fa }));
}

export function getPublicSettings(): {
  participation_amount_irr: number;
  payment_deadline_hours: number;
  active_loans_limit: number;
  renewal_days: number;
  dispute_window_days: number;
  rating_window_days: number;
  max_book_images: number;
  max_active_listings: number;
} {
  const s = db().settings;
  return {
    participation_amount_irr: s.participation_amount_irr,
    payment_deadline_hours: s.payment_deadline_hours,
    active_loans_limit: s.active_loans_limit,
    renewal_days: s.renewal_days,
    dispute_window_days: s.dispute_window_days,
    rating_window_days: s.rating_window_days,
    max_book_images: s.max_book_images,
    max_active_listings: s.max_active_listings,
  };
}

export function getMe(user: DbUser): UserMe {
  return toUserMe(db(), user);
}

export interface UpdateMeInput {
  display_name?: string;
  bio?: string | null;
  city_id?: number;
}

export function updateMe(user: DbUser, input: UpdateMeInput): UserMe {
  const store = db();
  if (input.display_name !== undefined) {
    const name = input.display_name.trim();
    if (name.length < 2 || name.length > 40) throw new AppError("PROFILE_001");
    user.display_name = name;
  }
  if (input.bio !== undefined) {
    if (input.bio !== null && input.bio.length > 300) {
      throw new AppError("VALIDATION_001", { field: "bio" });
    }
    user.bio = input.bio;
  }
  if (input.city_id !== undefined) {
    if (!store.cities.some((c) => c.id === input.city_id)) {
      throw new AppError("VALIDATION_001", { field: "city_id" });
    }
    user.city_id = input.city_id;
  }
  if (user.status === "pending_profile" && user.display_name.trim().length >= 2) {
    user.status = "active";
  }
  return toUserMe(store, user);
}

export function uploadAvatar(user: DbUser, dataUrl: string): UserMe {
  if (!isValidImageUrl(dataUrl)) throw new AppError("PROFILE_002");
  user.avatar_url = dataUrl;
  return toUserMe(db(), user);
}

export function getPublicProfile(userId: string): PublicProfile {
  const store = db();
  const user = findUser(store, userId);
  if (user.status !== "active" && user.status !== "pending_profile") {
    throw new AppError("NOT_FOUND_001");
  }
  const ratings: Rating[] = store.ratings
    .filter((r) => r.ratee_id === user.id && !r.hidden)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5)
    .map((r) => {
      const rater = store.users.find((u) => u.id === r.rater_id);
      return {
        id: r.id,
        stars: r.stars,
        comment: r.comment,
        rater_name: rater?.display_name || "کاربر BSS",
        created_at: r.created_at,
      };
    });
  const listings = store.books
    .filter((b) => b.owner_id === user.id && b.status === "active")
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((b) => toBookCard(store, b));
  return {
    id: user.id,
    display_name: user.display_name,
    avatar_url: user.avatar_url,
    city: cityOf(store, user.city_id),
    joined_at: user.joined_at,
    stats: computedStats(store, user.id),
    ratings,
    listings,
  };
}

export interface BookQuery {
  q?: string;
  city_id?: number;
  category_id?: number;
  condition?: string;
  availability?: string;
  owner_id?: string;
  status?: string;
  sort?: string;
  page?: number;
  limit?: number;
}

export function listPublicBooks(
  query: BookQuery,
): { data: BookCardItem[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  const store = db();
  runJobs(store);
  const availability = query.availability ?? "available";
  const q = (query.q ?? "").trim().toLowerCase();
  let books = store.books.filter((b) => {
    if (b.status !== "active") return false;
    if (query.owner_id && b.owner_id !== query.owner_id) return false;
    if (query.city_id && b.city_id !== query.city_id) return false;
    if (query.category_id && b.category_id !== query.category_id) return false;
    if (query.condition && b.condition !== query.condition) return false;
    const avail = bookAvailability(store, b);
    if (availability === "available" && avail !== "available") return false;
    if (availability === "on_loan" && avail !== "on_loan") return false;
    if (q && !`${b.title} ${b.author}`.toLowerCase().includes(q)) return false;
    return true;
  });
  books = books.sort((a, b) => {
    if (query.sort === "oldest") {
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    }
    if (query.sort === "title") return a.title.localeCompare(b.title, "fa");
    if (query.sort === "duration") return a.duration_days - b.duration_days;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
  const page = paginate(books.map((b) => toBookCard(store, b)), query.page ?? 1, query.limit ?? 12);
  return page;
}

export function listMyBooks(
  user: DbUser,
  query: BookQuery,
): { data: BookCardItem[]; meta: { page: number; limit: number; total: number; has_next: boolean } } {
  const store = db();
  runJobs(store);
  const q = (query.q ?? "").trim().toLowerCase();
  const books = store.books
    .filter((b) => b.owner_id === user.id)
    .filter((b) => (query.status ? b.status === query.status : b.status !== "removed"))
    .filter((b) => {
      if (q && !`${b.title} ${b.author}`.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return paginate(
    books.map((b) => toBookCard(store, b)),
    query.page ?? 1,
    query.limit ?? 50,
  );
}

export function getBookDetail(bookId: string, viewerId: string | null): BookDetail {
  const store = db();
  runJobs(store);
  const book = findBook(store, bookId);
  if ((book.status === "hidden" || book.status === "removed") && viewerId !== book.owner_id) {
    throw new AppError("BOOK_007");
  }
  return toBookDetail(store, book, viewerId);
}

export interface BookInput {
  title?: string;
  author?: string;
  translator?: string | null;
  publisher?: string | null;
  isbn?: string | null;
  description?: string | null;
  city_id?: number;
  category_id?: number | null;
  condition?: string;
  duration_days?: number;
  estimated_value_irr?: number | null;
  images?: string[];
}

function validateBookInput(store: ReturnType<typeof db>, input: BookInput, creating: boolean): void {
  if (creating || input.title !== undefined) {
    if (!input.title || input.title.trim().length < 1 || input.title.trim().length > 120) {
      throw new AppError("BOOK_001", { field: "title" });
    }
  }
  if (creating || input.author !== undefined) {
    if (!input.author || input.author.trim().length < 1 || input.author.trim().length > 80) {
      throw new AppError("BOOK_001", { field: "author" });
    }
  }
  if (input.description !== undefined && input.description !== null && input.description.length > 1000) {
    throw new AppError("BOOK_001", { field: "description" });
  }
  if (input.translator !== undefined && input.translator !== null && input.translator.trim().length > 120) {
    throw new AppError("BOOK_001", { field: "translator" });
  }
  if (input.publisher !== undefined && input.publisher !== null && input.publisher.trim().length > 120) {
    throw new AppError("BOOK_001", { field: "publisher" });
  }
  if (input.isbn !== undefined && input.isbn !== null && input.isbn.trim() !== "") {
    if (!normalizeIsbn(input.isbn)) {
      throw new AppError("VALIDATION_001", { field: "isbn" });
    }
  }
  if (creating || input.city_id !== undefined) {
    if (!input.city_id || !store.cities.some((c) => c.id === input.city_id)) {
      throw new AppError("BOOK_001", { field: "city_id" });
    }
  }
  if (input.category_id !== undefined && input.category_id !== null) {
    if (!store.categories.some((c) => c.id === input.category_id)) {
      throw new AppError("BOOK_001", { field: "category_id" });
    }
  }
  if (creating || input.condition !== undefined) {
    if (!input.condition || !CONDITIONS.includes(input.condition as BookCondition)) {
      throw new AppError("BOOK_001", { field: "condition" });
    }
  }
  if (creating || input.duration_days !== undefined) {
    const duration = input.duration_days ?? 0;
    if (!Number.isInteger(duration) || duration < 7 || duration > 90) {
      throw new AppError("BOOK_001", { field: "duration_days" });
    }
  }
  if (input.estimated_value_irr !== undefined && input.estimated_value_irr !== null) {
    if (
      !Number.isInteger(input.estimated_value_irr) ||
      input.estimated_value_irr <= 0 ||
      input.estimated_value_irr > 1_000_000_000
    ) {
      throw new AppError("BOOK_001", { field: "estimated_value_irr" });
    }
  }
  if (input.images !== undefined) {
    if (creating && (input.images.length < 1 || input.images.length > 3)) {
      throw new AppError(input.images.length > 3 ? "BOOK_003" : "BOOK_002");
    }
    if (input.images.length > 3) throw new AppError("BOOK_003");
    for (const image of input.images) {
      if (!isValidImageUrl(image)) throw new AppError("BOOK_002");
    }
  }
}

export function createBook(user: DbUser, input: BookInput): BookDetail {
  const store = db();
  validateBookInput(store, input, true);
  const activeListings = store.books.filter(
    (b) => b.owner_id === user.id && b.status === "active",
  ).length;
  if (activeListings >= store.settings.max_active_listings) throw new AppError("BOOK_005");
  const book: DbBook = {
    id: newId("b"),
    owner_id: user.id,
    title: (input.title ?? "").trim(),
    author: (input.author ?? "").trim(),
    translator: input.translator?.trim() || null,
    publisher: input.publisher?.trim() || null,
    isbn: input.isbn ? normalizeIsbn(input.isbn) : null,
    description: input.description?.trim() || null,
    category_id: input.category_id ?? null,
    city_id: input.city_id ?? user.city_id,
    condition: (input.condition as BookCondition) ?? "good",
    status: "active",
    duration_days: input.duration_days ?? 30,
    estimated_value_irr: input.estimated_value_irr ?? null,
    images: (input.images ?? []).map((url, index) => ({
      id: newId("img"),
      url,
      sort_order: index,
    })),
    created_at: nowIso(),
  };
  store.books.push(book);
  return toBookDetail(store, book, user.id);
}

export function updateBook(user: DbUser, bookId: string, input: BookInput): BookDetail {
  const store = db();
  const book = findBook(store, bookId);
  if (book.owner_id !== user.id) throw new AppError("AUTHZ_001");
  if (book.status === "hidden") {
    throw new AppError("BOOK_004", { reason: "hidden_by_admin" });
  }
  validateBookInput(store, input, false);
  if (input.title !== undefined) book.title = input.title.trim();
  if (input.author !== undefined) book.author = input.author.trim();
  if (input.translator !== undefined) book.translator = input.translator?.trim() || null;
  if (input.publisher !== undefined) book.publisher = input.publisher?.trim() || null;
  if (input.isbn !== undefined) book.isbn = input.isbn ? normalizeIsbn(input.isbn) : null;
  if (input.description !== undefined) book.description = input.description?.trim() || null;
  if (input.city_id !== undefined) book.city_id = input.city_id;
  if (input.category_id !== undefined) book.category_id = input.category_id;
  if (input.condition !== undefined) book.condition = input.condition as BookCondition;
  if (input.duration_days !== undefined) book.duration_days = input.duration_days;
  if (input.estimated_value_irr !== undefined) book.estimated_value_irr = input.estimated_value_irr;
  return toBookDetail(store, book, user.id);
}

export function setBookStatus(
  user: DbUser,
  bookId: string,
  status: Extract<BookStatus, "active" | "paused">,
): BookDetail {
  const store = db();
  const book = findBook(store, bookId);
  if (book.owner_id !== user.id) throw new AppError("AUTHZ_001");
  if (book.status === "hidden" || book.status === "removed") {
    throw new AppError("BOOK_004");
  }
  if (status === "paused" && activeLoanForBook(store, book.id)) {
    throw new AppError("BOOK_004");
  }
  book.status = status;
  return toBookDetail(store, book, user.id);
}

export function removeBook(user: DbUser, bookId: string): void {
  const store = db();
  const book = findBook(store, bookId);
  if (book.owner_id !== user.id) throw new AppError("AUTHZ_001");
  if (activeLoanForBook(store, book.id)) throw new AppError("BOOK_004");
  book.status = "removed";
}

export function addBookImage(user: DbUser, bookId: string, dataUrl: string): BookDetail {
  const store = db();
  const book = findBook(store, bookId);
  if (book.owner_id !== user.id) throw new AppError("AUTHZ_001");
  if (book.images.length >= store.settings.max_book_images) throw new AppError("BOOK_003");
  if (!isValidImageUrl(dataUrl)) throw new AppError("BOOK_002");
  book.images.push({ id: newId("img"), url: dataUrl, sort_order: book.images.length });
  return toBookDetail(store, book, user.id);
}

export function removeBookImage(user: DbUser, bookId: string, imageId: string): BookDetail {
  const store = db();
  const book = findBook(store, bookId);
  if (book.owner_id !== user.id) throw new AppError("AUTHZ_001");
  if (book.images.length <= 1) throw new AppError("BOOK_002");
  const exists = book.images.some((img) => img.id === imageId);
  if (!exists) throw new AppError("BOOK_007");
  book.images = book.images.filter((img) => img.id !== imageId).map((img, index) => ({ ...img, sort_order: index }));
  return toBookDetail(store, book, user.id);
}

export function getUserPublic(userId: string): UserPublic {
  return toUserPublic(db(), findUser(db(), userId));
}
