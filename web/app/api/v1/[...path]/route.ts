import { NextRequest, NextResponse } from "next/server";
import { AppError, errorPayload } from "@/lib/errors";
import { isMockMode } from "@/lib/server/api";
import type { DbAdmin } from "@/server/mock/db";
import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  ADMIN_ACCESS_COOKIE,
  ADMIN_REFRESH_COOKIE,
  REFRESH_COOKIE,
  REFRESH_TTL_SECONDS,
  logoutAdminSession,
  logoutSession,
  refreshAdminSession,
  refreshUserSession,
  requestOtp,
  resolveAdminSession,
  requireUserSession,
  resolveUserSession,
  verifyOtp,
  type TokenPair,
} from "@/server/mock/auth";
import {
  createBook,
  getBookDetail,
  getMe,
  getPublicProfile,
  getPublicSettings,
  listCategories,
  listCities,
  listMyBooks,
  listPublicBooks,
  removeBook,
  removeBookImage,
  addBookImage,
  setBookStatus,
  suggestNames,
  suggestWorks,
  updateBook,
  updateMe,
  uploadAvatar,
} from "@/server/mock/catalog";
import {
  acceptRequest,
  cancelLoan,
  cancelRequest,
  confirmHandover,
  confirmReturn,
  createRating,
  createRequest,
  decideRenewal,
  getLoanDetail,
  getRequestDetail,
  handlePaymentCallback,
  initPayment,
  listLoans,
  listRequests,
  rejectRequest,
  requestRenewal,
  sendHandoverCode,
  sendReturnCode,
  simulatePayment,
  setPhoneShare,
} from "@/server/mock/lending";
import {
  addDisputeEvidence,
  createDispute,
  getConversation,
  getDisputeDetail,
  listConversations,
  listMyDisputes,
  listNotifications,
  markAllNotificationsRead,
  markConversationRead,
  markNotificationRead,
  reportMessage,
  sendMessage,
  unreadCount,
} from "@/server/mock/social";
import {
  adjustLedger,
  can,
  claimDispute,
  createAdminAccount,
  decideDispute,
  exportLedgerCsv,
  forceCancelLoan,
  getAdminBook,
  getAdminDispute,
  getAdminLoan,
  getAdminMe,
  getDashboard,
  getSettings,
  getUserDetail,
  listAdminAccounts,
  listAdminBooks,
  listAdminDisputes,
  listAdminLoans,
  listAudit,
  listLedger,
  listSmsLogs,
  listUsers,
  markDisputePayout,
  setBookHidden,
  setUserSuspended,
  updateAdminAccount,
  updateSettings,
} from "@/server/mock/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ path?: string[] }>;
}

function requestIdOf(req: NextRequest): string {
  const supplied = req.headers.get("x-request-id");
  if (supplied && supplied.length <= 100) return supplied;
  return globalThis.crypto.randomUUID();
}

function respond(
  data: unknown,
  requestId: string,
  status = 200,
  init?: ResponseInit,
): NextResponse {
  const res = NextResponse.json(data, {
    ...init,
    status,
    headers: { "X-Request-Id": requestId, "Cache-Control": "no-store", ...(init?.headers ?? {}) },
  });
  return res;
}

function noContent(requestId: string): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: { "X-Request-Id": requestId, "Cache-Control": "no-store" },
  });
}

function setCookie(
  res: NextResponse,
  name: string,
  value: string,
  maxAge: number,
  path: string,
): void {
  res.cookies.set(name, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path,
    maxAge,
  });
}

function clearCookie(res: NextResponse, name: string, path: string): void {
  res.cookies.set(name, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path,
    maxAge: 0,
  });
}

function applyUserCookies(res: NextResponse, tokens: TokenPair): void {
  setCookie(res, ACCESS_COOKIE, tokens.access, ACCESS_TTL_SECONDS, "/");
  setCookie(res, REFRESH_COOKIE, tokens.refresh, REFRESH_TTL_SECONDS, "/api/v1/auth");
}

function applyAdminCookies(res: NextResponse, tokens: TokenPair): void {
  setCookie(res, ADMIN_ACCESS_COOKIE, tokens.access, ACCESS_TTL_SECONDS, "/");
  setCookie(res, ADMIN_REFRESH_COOKIE, tokens.refresh, REFRESH_TTL_SECONDS, "/api/v1/admin/auth");
}

async function parseBody(req: NextRequest): Promise<Record<string, unknown>> {
  try {
    const value = (await req.json()) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new AppError("VALIDATION_001");
    }
    return value as Record<string, unknown>;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("VALIDATION_001");
  }
}

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

async function parseImageUpload(
  req: NextRequest,
  errorCode: "PROFILE_002" | "BOOK_002",
): Promise<{ dataUrl: string; isMultipart: boolean }> {
  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    const entry = form?.get("file");
    if (!(entry instanceof File)) throw new AppError(errorCode);
    if (!ALLOWED_IMAGE_MIME.has(entry.type) || entry.size <= 0 || entry.size > MAX_IMAGE_BYTES) {
      throw new AppError(errorCode);
    }
    const base64 = Buffer.from(await entry.arrayBuffer()).toString("base64");
    return { dataUrl: `data:${entry.type};base64,${base64}`, isMultipart: true };
  }
  const body = await parseBody(req);
  return { dataUrl: str(body.image), isMultipart: false };
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function num(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

async function resolveAdminFromApi(req: NextRequest, adminAt: string | undefined): Promise<DbAdmin> {
  if (adminAt) {
    const mockAdmin = resolveAdminSession(adminAt);
    if (mockAdmin) return mockAdmin;
    if (isMockMode()) throw new AppError("AUTH_007");
    const base = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8080";
    const res = await fetch(`${base}/api/v1/admin/me`, {
      headers: {
        Accept: "application/json",
        Cookie: req.headers.get("cookie") ?? "",
      },
      cache: "no-store",
    }).catch(() => null);
    if (res?.ok) {
      const me = (await res.json()) as { id: string; name: string; role: DbAdmin["role"] };
      return { id: me.id, name: me.name, phone: "", role: me.role };
    }
  }
  throw new AppError("AUTH_007");
}

function queryOf(req: NextRequest): Record<string, string> {
  return Object.fromEntries(req.nextUrl.searchParams.entries());
}

async function handle(req: NextRequest, ctx: RouteContext): Promise<NextResponse> {
  const requestId = requestIdOf(req);
  try {
    const { path = [] } = await ctx.params;
    const method = req.method.toUpperCase();
    const mutating = method === "POST" || method === "PATCH" || method === "PUT" || method === "DELETE";
    const isCallback = path[0] === "payments" && path[1] === "callback";
    if (mutating && !isCallback) {
      if (req.headers.get("x-requested-with") !== "XMLHttpRequest") {
        throw new AppError("AUTH_009");
      }
      const origin = req.headers.get("origin");
      if (origin) {
        const host = req.headers.get("host");
        try {
          if (new URL(origin).host !== host) throw new AppError("AUTH_009");
        } catch {
          throw new AppError("AUTH_009");
        }
      }
    }

    const at = req.cookies.get(ACCESS_COOKIE)?.value;
    const adminAt = req.cookies.get(ADMIN_ACCESS_COOKIE)?.value;

    // ---------- reference & health ----------
    if (path.length === 1 && path[0] === "health" && method === "GET") {
      return respond({ status: "ok", mock: true }, requestId);
    }
    if (path.length === 1 && path[0] === "cities" && method === "GET") {
      return respond(listCities(), requestId);
    }
    if (path.length === 1 && path[0] === "categories" && method === "GET") {
      return respond(listCategories(), requestId);
    }
    if (path.length === 2 && path[0] === "references" && method === "GET") {
      requireUserSession(at);
      const q = queryOf(req).q ?? "";
      if (path[1] === "authors") return respond(suggestNames("authors", q), requestId);
      if (path[1] === "translators") return respond(suggestNames("translators", q), requestId);
      if (path[1] === "publishers") return respond(suggestNames("publishers", q), requestId);
      if (path[1] === "works") return respond(suggestWorks(q), requestId);
    }
    if (path[0] === "settings" && path[1] === "public" && method === "GET") {
      return respond(getPublicSettings(), requestId);
    }

    // ---------- auth ----------
    if (path[0] === "auth") {
      if (path[1] === "otp" && path[2] === "request" && method === "POST") {
        const body = await parseBody(req);
        const result = requestOtp(str(body.phone), "login");
        return respond({ challenge_id: result.challenge_id, expires_in: result.expires_in }, requestId);
      }
      if (path[1] === "otp" && path[2] === "verify" && method === "POST") {
        const body = await parseBody(req);
        const result = verifyOtp(str(body.challenge_id), str(body.code), "login");
        if (!("user" in result)) throw new AppError("AUTH_008");
        const res = respond({ user: result.user, onboarded: result.onboarded }, requestId);
        applyUserCookies(res, result.tokens);
        return res;
      }
      if (path[1] === "refresh" && method === "POST") {
        const rt = req.cookies.get(REFRESH_COOKIE)?.value;
        const result = refreshUserSession(rt);
        const res = respond({ user: result.user }, requestId);
        applyUserCookies(res, result.tokens);
        return res;
      }
      if (path[1] === "logout" && method === "POST") {
        logoutSession(at);
        const res = respond({ ok: true }, requestId);
        clearCookie(res, ACCESS_COOKIE, "/");
        clearCookie(res, REFRESH_COOKIE, "/api/v1/auth");
        return res;
      }
    }

    // ---------- admin auth ----------
    if (path[0] === "admin" && path[1] === "auth") {
      if (path[2] === "otp" && path[3] === "request" && method === "POST") {
        const body = await parseBody(req);
        const result = requestOtp(str(body.phone), "admin_login");
        return respond({ challenge_id: result.challenge_id, expires_in: result.expires_in }, requestId);
      }
      if (path[2] === "otp" && path[3] === "verify" && method === "POST") {
        const body = await parseBody(req);
        const result = verifyOtp(str(body.challenge_id), str(body.code), "admin_login");
        if (!("admin" in result)) throw new AppError("AUTH_008");
        const res = respond({ admin: result.admin }, requestId);
        applyAdminCookies(res, result.tokens);
        return res;
      }
      if (path[2] === "refresh" && method === "POST") {
        const rt = req.cookies.get(ADMIN_REFRESH_COOKIE)?.value;
        const result = refreshAdminSession(rt);
        const res = respond({ admin: result.admin }, requestId);
        applyAdminCookies(res, result.tokens);
        return res;
      }
      if (path[2] === "logout" && method === "POST") {
        logoutAdminSession(adminAt);
        const res = respond({ ok: true }, requestId);
        clearCookie(res, ADMIN_ACCESS_COOKIE, "/");
        clearCookie(res, ADMIN_REFRESH_COOKIE, "/api/v1/admin/auth");
        return res;
      }
      if (path[2] === "me" && method === "GET") {
        const admin = await resolveAdminFromApi(req, adminAt);
        return respond(getAdminMe(admin), requestId);
      }
    }

    // ---------- current user ----------
    if (path[0] === "me") {
      const user = requireUserSession(at);
      if (path.length === 1 && method === "GET") return respond(getMe(user), requestId);
      if (path.length === 1 && method === "PATCH") {
        const body = await parseBody(req);
        return respond(
          updateMe(user, {
            display_name: body.display_name === undefined ? undefined : str(body.display_name),
            bio: body.bio === undefined ? undefined : body.bio === null ? null : str(body.bio),
            city_id: num(body.city_id),
          }),
          requestId,
        );
      }
      if (path[1] === "avatar" && method === "POST") {
        const { dataUrl } = await parseImageUpload(req, "PROFILE_002");
        return respond(uploadAvatar(user, dataUrl), requestId);
      }
      if (path[1] === "books" && method === "GET") {
        const q = queryOf(req);
        return respond(
          listMyBooks(user, { status: q.status, q: q.q, page: num(q.page), limit: num(q.limit) }),
          requestId,
        );
      }
      if (path[1] === "requests" && method === "GET") {
        return respond(listRequests(user, { ...queryOf(req), direction: "outgoing" }), requestId);
      }
      if (path[1] === "incoming-requests" && method === "GET") {
        return respond(listRequests(user, { ...queryOf(req), direction: "incoming" }), requestId);
      }
      if (path[1] === "loans" && method === "GET") {
        return respond(listLoans(user, queryOf(req)), requestId);
      }
      if (path[1] === "disputes" && method === "GET") {
        return respond(listMyDisputes(user, queryOf(req)), requestId);
      }
      if (path[1] === "notifications" && method === "GET") {
        if (path[2] === "unread-count") {
          return respond({ count: unreadCount(user) }, requestId);
        }
        return respond(listNotifications(user, queryOf(req)), requestId);
      }
      if (path[1] === "notifications" && path[2] === "read-all" && method === "POST") {
        markAllNotificationsRead(user);
        return respond({ ok: true }, requestId);
      }
      if (path[1] === "notifications" && path[3] === "read" && method === "POST") {
        markNotificationRead(user, path[2]);
        return respond({ ok: true }, requestId);
      }
    }

    // ---------- notifications ----------
    if (path[0] === "notifications") {
      const user = requireUserSession(at);
      if (path.length === 1 && method === "GET") {
        return respond(listNotifications(user, queryOf(req)), requestId);
      }
      if (path.length === 2 && path[1] === "unread-count" && method === "GET") {
        return respond({ count: unreadCount(user) }, requestId);
      }
      if (path.length === 2 && path[1] === "read-all" && method === "POST") {
        markAllNotificationsRead(user);
        return respond({ ok: true }, requestId);
      }
      if (path.length === 3 && path[2] === "read" && method === "POST") {
        markNotificationRead(user, path[1]);
        return respond({ ok: true }, requestId);
      }
    }

    // ---------- public users ----------
    if (path[0] === "users" && path.length === 2 && method === "GET") {
      return respond(getPublicProfile(path[1]), requestId);
    }

    // ---------- books ----------
    if (path[0] === "books") {
      if (path.length === 1 && method === "GET") {
        const query = queryOf(req);
        const viewer = resolveUserSession(at);
        const ownerId = query.owner_id;
        const base = {
          q: query.q,
          city_id: num(query.city_id),
          category_id: num(query.category_id),
          condition: query.condition,
          availability: query.availability,
          sort: query.sort,
          page: num(query.page),
          limit: num(query.limit),
        };
        if (viewer && ownerId === viewer.id) {
          return respond(listMyBooks(viewer, { ...base, status: query.status }), requestId);
        }
        return respond(listPublicBooks({ ...base, owner_id: ownerId }), requestId);
      }
      if (path.length === 1 && method === "POST") {
        const user = requireUserSession(at);
        const body = await parseBody(req);
        return respond(createBook(user, body), requestId, 201);
      }
      if (path.length === 2 && method === "GET") {
        const viewer = resolveUserSession(at);
        return respond(getBookDetail(path[1], viewer?.id ?? null), requestId);
      }
      if (path.length === 2 && method === "PATCH") {
        const user = requireUserSession(at);
        const body = await parseBody(req);
        if (typeof body.status === "string" && Object.keys(body).length === 1) {
          if (body.status !== "active" && body.status !== "paused") {
            throw new AppError("VALIDATION_001");
          }
          return respond(setBookStatus(user, path[1], body.status), requestId);
        }
        return respond(updateBook(user, path[1], body), requestId);
      }
      if (path.length === 2 && method === "DELETE") {
        const user = requireUserSession(at);
        removeBook(user, path[1]);
        return noContent(requestId);
      }
      if (path.length === 3 && path[2] === "images" && method === "POST") {
        const user = requireUserSession(at);
        const { dataUrl, isMultipart } = await parseImageUpload(req, "BOOK_002");
        const detail = addBookImage(user, path[1], dataUrl);
        return respond(
          isMultipart ? detail.images[detail.images.length - 1] : detail,
          requestId,
          isMultipart ? 201 : 200,
        );
      }
      if (path.length === 4 && path[2] === "images" && method === "DELETE") {
        const user = requireUserSession(at);
        return respond(removeBookImage(user, path[1], path[3]), requestId);
      }
      if (path.length === 3 && path[2] === "status" && method === "PATCH") {
        const user = requireUserSession(at);
        const body = await parseBody(req);
        const status = str(body.status);
        if (status !== "active" && status !== "paused") throw new AppError("VALIDATION_001");
        return respond(setBookStatus(user, path[1], status), requestId);
      }
      if (path.length === 3 && path[2] === "requests" && method === "POST") {
        const user = requireUserSession(at);
        return respond(createRequest(user, path[1]), requestId, 201);
      }
    }

    // ---------- requests ----------
    if (path[0] === "requests" && path.length === 2) {
      const user = requireUserSession(at);
      if (method === "GET") return respond(getRequestDetail(user, path[1]), requestId);
      if (method === "POST") {
        throw new AppError("NOT_FOUND_001");
      }
    }
    if (path[0] === "requests" && path.length === 3 && method === "POST") {
      const user = requireUserSession(at);
      if (path[2] === "accept") {
        const loan = acceptRequest(user, path[1]);
        return respond({ ...loan, loan_id: loan.id }, requestId);
      }
      if (path[2] === "reject") return respond(rejectRequest(user, path[1]), requestId);
      if (path[2] === "cancel") return respond(cancelRequest(user, path[1]), requestId);
    }

    // ---------- loans ----------
    if (path[0] === "loans" && path.length >= 2) {
      const user = requireUserSession(at);
      const loanId = path[1];
      if (path.length === 2 && method === "GET") {
        return respond(getLoanDetail(user, loanId), requestId);
      }
      if (path.length === 3 && path[2] === "payment" && method === "POST") {
        return respond(initPayment(user, loanId), requestId);
      }
      if (path.length === 3 && path[2] === "cancel" && method === "POST") {
        const body = await parseBody(req);
        return respond(cancelLoan(user, loanId, str(body.reason)), requestId);
      }
      if (path.length === 4 && (path[2] === "handover" || path[2] === "return") && path[3] === "start" && method === "POST") {
        if (path[2] === "handover") return respond(sendHandoverCode(user, loanId), requestId);
        return respond(sendReturnCode(user, loanId), requestId);
      }
      if (path.length === 4 && (path[2] === "handover" || path[2] === "return") && path[3] === "confirm" && method === "POST") {
        const body = await parseBody(req);
        if (path[2] === "handover") return respond(confirmHandover(user, loanId, str(body.code)), requestId);
        return respond(confirmReturn(user, loanId, str(body.code)), requestId);
      }
      if (path.length === 3 && path[2] === "renew" && method === "POST") {
        return respond(requestRenewal(user, loanId), requestId);
      }
      if (
        path.length === 4 &&
        (path[2] === "renew" || path[2] === "renewal") &&
        method === "POST"
      ) {
        if (path[3] === "approve") return respond(decideRenewal(user, loanId, true), requestId);
        if (path[3] === "reject") return respond(decideRenewal(user, loanId, false), requestId);
      }
      if (path.length === 3 && path[2] === "share-phone" && (method === "POST" || method === "DELETE")) {
        return respond(setPhoneShare(user, loanId, method === "POST"), requestId);
      }
      if (path.length === 3 && path[2] === "ratings" && method === "POST") {
        const body = await parseBody(req);
        return respond(
          createRating(user, loanId, num(body.stars) ?? 0, body.comment === null ? null : str(body.comment) || null),
          requestId,
          201,
        );
      }
      if (path.length === 3 && path[2] === "disputes" && method === "POST") {
        const body = await parseBody(req);
        return respond(
          createDispute(user, loanId, { type: str(body.type), description: str(body.description) }),
          requestId,
          201,
        );
      }
    }

    // ---------- payments ----------
    if (path[0] === "payments") {
      if (path[1] === "callback" && (method === "GET" || method === "POST")) {
        const query = queryOf(req);
        const body = method === "POST" ? await parseBody(req) : {};
        const trackId = str(body.track_id) || query.track_id || query.trackId || "";
        const successRaw = body.success ?? query.success;
        const success =
          successRaw === true || successRaw === "true" || successRaw === "1" || query.status === "success";
        return respond(handlePaymentCallback(trackId, success), requestId);
      }
      if (path[1] === "mock" && path[2] === "complete" && method === "POST") {
        if (process.env.BSS_DISABLE_MOCK_PAYMENTS === "1") throw new AppError("PAY_003");
        const body = await parseBody(req);
        const result = simulatePayment(str(body.payment_id), body.success === true);
        return respond(
          {
            ...result,
            redirect_url: `/payment/result?status=${result.status === "paid" ? "paid" : "failed"}&loan=${result.loan_id}`,
          },
          requestId,
        );
      }
    }

    // ---------- conversations ----------
    if (path[0] === "conversations") {
      const user = requireUserSession(at);
      if (path.length === 1 && method === "GET") {
        return respond({ data: listConversations(user) }, requestId);
      }
      if (path.length === 2 && method === "GET") {
        return respond(getConversation(user, path[1]), requestId);
      }
      if (path.length === 3 && path[2] === "messages" && method === "GET") {
        const conversation = getConversation(user, path[1]);
        const before = req.nextUrl.searchParams.get("before");
        const limit = Math.min(100, Math.max(1, num(req.nextUrl.searchParams.get("limit")) ?? 50));
        markConversationRead(user, path[1]);
        let messages = conversation.messages;
        if (before) messages = messages.filter((m) => new Date(m.created_at) < new Date(before));
        return respond(
          { data: messages.slice(-limit), meta: { has_more: messages.length > limit } },
          requestId,
        );
      }
      if (path.length === 3 && path[2] === "messages" && method === "POST") {
        const body = await parseBody(req);
        return respond(sendMessage(user, path[1], str(body.body)), requestId, 201);
      }
      if (path.length === 3 && path[2] === "read" && method === "POST") {
        markConversationRead(user, path[1]);
        return respond({ ok: true }, requestId);
      }
    }

    // ---------- messages ----------
    if (path[0] === "messages" && path.length === 3 && path[2] === "report" && method === "POST") {
      const user = requireUserSession(at);
      const body = await parseBody(req);
      return respond(reportMessage(user, path[1], str(body.reason)), requestId);
    }

    // ---------- disputes (user) ----------
    if (path[0] === "disputes" && path.length === 2 && method === "GET") {
      const user = requireUserSession(at);
      return respond(getDisputeDetail(user, path[1]), requestId);
    }
    if (path[0] === "disputes" && path.length === 3 && path[2] === "evidence" && method === "POST") {
      const user = requireUserSession(at);
      const body = await parseBody(req);
      const images = Array.isArray(body.images) ? body.images.map((v) => str(v)) : [str(body.image)];
      return respond(addDisputeEvidence(user, path[1], images.filter(Boolean)), requestId);
    }

    // ---------- admin ----------
    if (path[0] === "admin") {
      const admin = await resolveAdminFromApi(req, adminAt);
      if (path.length === 2 && path[1] === "me" && method === "GET") {
        return respond(getAdminMe(admin), requestId);
      }
      if (path[1] === "admins") {
        if (path.length === 2 && method === "GET") {
          const q = queryOf(req);
          return respond(
            listAdminAccounts(admin, {
              q: q.q,
              role: q.role,
              is_active: q.is_active,
              page: num(q.page),
              limit: num(q.limit),
            }),
            requestId,
          );
        }
        if (path.length === 2 && method === "POST") {
          const body = await parseBody(req);
          return respond(
            createAdminAccount(admin, {
              user_id: typeof body.user_id === "string" ? body.user_id : undefined,
              phone: typeof body.phone === "string" ? body.phone : undefined,
              name: str(body.name),
              role: str(body.role),
              reason: typeof body.reason === "string" ? body.reason : undefined,
            }),
            requestId,
            201,
          );
        }
        if (path.length === 3 && method === "PATCH") {
          const body = await parseBody(req);
          return respond(
            updateAdminAccount(admin, path[2], {
              name: typeof body.name === "string" ? body.name : undefined,
              role: typeof body.role === "string" ? body.role : undefined,
              is_active: typeof body.is_active === "boolean" ? body.is_active : undefined,
              reason: typeof body.reason === "string" ? body.reason : undefined,
            }),
            requestId,
          );
        }
      }
      if (path[1] === "dashboard" && method === "GET") {
        return respond(getDashboard(admin), requestId);
      }
      if (path[1] === "users") {
        if (path.length === 2 && method === "GET") {
          return respond(listUsers(admin, queryOf(req)), requestId);
        }
        if (path.length === 3 && method === "GET") {
          return respond(getUserDetail(admin, path[2]), requestId);
        }
        if (path.length === 4 && path[3] === "suspend" && method === "POST") {
          const body = await parseBody(req);
          return respond(setUserSuspended(admin, path[2], true, str(body.reason)), requestId);
        }
        if (path.length === 4 && path[3] === "unsuspend" && method === "POST") {
          const body = await parseBody(req);
          return respond(setUserSuspended(admin, path[2], false, str(body.reason)), requestId);
        }
      }
      if (path[1] === "books") {
        if (path.length === 2 && method === "GET") {
          return respond(listAdminBooks(admin, queryOf(req)), requestId);
        }
        if (path.length === 3 && method === "GET") {
          return respond(getAdminBook(admin, path[2]), requestId);
        }
        if (path.length === 4 && (path[3] === "hide" || path[3] === "unhide") && method === "POST") {
          const body = await parseBody(req);
          return respond(
            setBookHidden(admin, path[2], path[3] === "hide", str(body.reason) || "بدون توضیح"),
            requestId,
          );
        }
      }
      if (path[1] === "loans") {
        if (path.length === 2 && method === "GET") {
          return respond(listAdminLoans(admin, queryOf(req)), requestId);
        }
        if (path.length === 3 && method === "GET") {
          return respond(getAdminLoan(admin, path[2]), requestId);
        }
        if (path.length === 4 && path[3] === "force-cancel" && method === "POST") {
          const body = await parseBody(req);
          return respond(forceCancelLoan(admin, path[2], str(body.reason)), requestId);
        }
      }
      if (path[1] === "disputes") {
        if (path.length === 2 && method === "GET") {
          return respond(listAdminDisputes(admin, queryOf(req)), requestId);
        }
        if (path.length === 3 && method === "GET") {
          return respond(getAdminDispute(admin, path[2]), requestId);
        }
        if (path.length === 4 && path[3] === "claim" && method === "POST") {
          return respond(claimDispute(admin, path[2]), requestId);
        }
        if (path.length === 4 && path[3] === "decision" && method === "POST") {
          const body = await parseBody(req);
          return respond(
            decideDispute(admin, path[2], {
              outcome: str(body.outcome),
              note: str(body.note),
              compensation_amount_irr: num(body.compensation_amount_irr),
            }),
            requestId,
          );
        }
        if (path.length === 4 && path[3] === "payout-record" && method === "POST") {
          const body = await parseBody(req);
          return respond(markDisputePayout(admin, path[2], str(body.reference)), requestId);
        }
      }
      if (path[1] === "settings") {
        if (path.length === 2 && method === "GET") return respond(getSettings(admin), requestId);
        if (path.length === 2 && method === "PATCH") {
          const body = await parseBody(req);
          return respond(updateSettings(admin, body), requestId);
        }
      }
      if (path[1] === "ledgers" && path[2] === "adjustment" && path.length === 3 && method === "POST") {
        const body = await parseBody(req);
        const ledger = str(body.ledger);
        if (ledger !== "fund" && ledger !== "platform") throw new AppError("VALIDATION_001");
        if (!can(admin, ledger === "fund" ? "fund_ledger" : "platform_ledger")) {
          throw new AppError("AUTHZ_001");
        }
        return respond(
          adjustLedger(admin, ledger, num(body.amount_irr) ?? 0, str(body.note)),
          requestId,
          201,
        );
      }
      if (path[1] === "ledgers" && path[2]) {
        const ledger = path[2] === "fund" ? "fund" : path[2] === "platform" ? "platform" : null;
        if (!ledger) throw new AppError("NOT_FOUND_001");
        if (path.length === 3 && method === "GET") {
          return respond(listLedger(admin, ledger, queryOf(req)), requestId);
        }
        if (path.length === 4 && path[3] === "export.csv" && method === "GET") {
          if (ledger === "platform" && !can(admin, "platform_ledger")) throw new AppError("AUTHZ_001");
          const csv = exportLedgerCsv(admin, ledger);
          return new NextResponse(csv, {
            status: 200,
            headers: {
              "Content-Type": "text/csv; charset=utf-8",
              "Content-Disposition": `attachment; filename="${ledger}-ledger.csv"`,
              "X-Request-Id": requestId,
              "Cache-Control": "no-store",
            },
          });
        }
      }
      if (path[1] === "audit" && path.length === 2 && method === "GET") {
        return respond(listAudit(admin, queryOf(req)), requestId);
      }
      if (path[1] === "sms-logs" && path.length === 2 && method === "GET") {
        return respond(listSmsLogs(admin, queryOf(req)), requestId);
      }
    }

    throw new AppError("NOT_FOUND_001");
  } catch (error) {
    if (error instanceof AppError) {
      return respond(errorPayload(error.code, requestId, error.details), requestId, error.status);
    }
    console.error(`[mock-api] ${requestId} unexpected error`, error instanceof Error ? error.message : "unknown");
    return respond(errorPayload("INTERNAL_001", requestId), requestId, 500);
  }
}

export async function GET(req: NextRequest, ctx: RouteContext): Promise<NextResponse> {
  return handle(req, ctx);
}
export async function POST(req: NextRequest, ctx: RouteContext): Promise<NextResponse> {
  return handle(req, ctx);
}
export async function PATCH(req: NextRequest, ctx: RouteContext): Promise<NextResponse> {
  return handle(req, ctx);
}
export async function PUT(req: NextRequest, ctx: RouteContext): Promise<NextResponse> {
  return handle(req, ctx);
}
export async function DELETE(req: NextRequest, ctx: RouteContext): Promise<NextResponse> {
  return handle(req, ctx);
}
export async function OPTIONS(): Promise<NextResponse> {
  return new NextResponse(null, { status: 204 });
}
