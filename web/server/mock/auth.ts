import { AppError } from "@/lib/errors";
import { newId, type DbAdmin, type DbAdminSession, type DbSession, type DbUser } from "./db";
import { addSms, db, findUser, nowIso, toUserMe } from "./shared";
import type { UserMe } from "@/lib/types";

export const ACCESS_COOKIE = "bss_at";
export const REFRESH_COOKIE = "bss_rt";
export const ADMIN_ACCESS_COOKIE = "bss_aa";
export const ADMIN_REFRESH_COOKIE = "bss_ar";

export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_SECONDS = 14 * 24 * 60 * 60;
const OTP_TTL_SECONDS = 120;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_PER_HOUR = 5;

export const MOCK_OTP_CODE = "123456";

export interface TokenPair {
  access: string;
  refresh: string;
}

export interface LoginResult {
  user: UserMe;
  onboarded: boolean;
  tokens: TokenPair;
}

export interface AdminLoginResult {
  admin: DbAdmin;
  tokens: TokenPair;
}

const latinDigits = "0123456789";
const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
const arabicDigits = "٠١٢٣٤٥٦٧٨٩";

export function normalizePhone(input: string): string {
  let value = "";
  for (const ch of input.trim()) {
    const p = persianDigits.indexOf(ch);
    const a = arabicDigits.indexOf(ch);
    if (p >= 0) value += latinDigits[p];
    else if (a >= 0) value += latinDigits[a];
    else if (ch === " " || ch === "-" || ch === "(" || ch === ")") continue;
    else value += ch;
  }
  if (value.startsWith("+98")) value = `0${value.slice(3)}`;
  else if (value.startsWith("0098")) value = `0${value.slice(4)}`;
  else if (/^9\d{9}$/.test(value)) value = `0${value}`;
  if (!/^09\d{9}$/.test(value)) throw new AppError("AUTH_001");
  return value;
}

function token(): string {
  return `${globalThis.crypto.randomUUID().replace(/-/g, "")}${Math.random().toString(36).slice(2)}`;
}

function createUserSession(store: ReturnType<typeof db>, userId: string): TokenPair {
  const active = store.sessions.filter((s) => s.user_id === userId && !s.revoked_at);
  if (active.length >= 10) {
    const oldest = active.sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    )[0];
    oldest.revoked_at = nowIso();
    oldest.revoked_reason = "session_limit";
  }
  const tokens: TokenPair = { access: token(), refresh: token() };
  const session: DbSession = {
    id: newId("ses"),
    user_id: userId,
    access_token: tokens.access,
    refresh_token: tokens.refresh,
    access_expires_at: Date.now() + ACCESS_TTL_SECONDS * 1000,
    refresh_expires_at: Date.now() + REFRESH_TTL_SECONDS * 1000,
    agent: "browser",
    created_at: nowIso(),
    revoked_at: null,
    revoked_reason: null,
    previous_refresh_tokens: [],
  };
  store.sessions.push(session);
  return tokens;
}

function createAdminSession(store: ReturnType<typeof db>, adminId: string): TokenPair {
  const tokens: TokenPair = { access: token(), refresh: token() };
  const session: DbAdminSession = {
    id: newId("ases"),
    admin_id: adminId,
    access_token: tokens.access,
    refresh_token: tokens.refresh,
    access_expires_at: Date.now() + ACCESS_TTL_SECONDS * 1000,
    refresh_expires_at: Date.now() + REFRESH_TTL_SECONDS * 1000,
    created_at: nowIso(),
    revoked_at: null,
    previous_refresh_tokens: [],
  };
  store.adminSessions.push(session);
  return tokens;
}

export function requestOtp(
  phoneInput: string,
  purpose: "login" | "admin_login",
): { challenge_id: string; expires_in: number; is_admin: boolean } {
  const store = db();
  const phone = normalizePhone(phoneInput);
  const now = Date.now();
  const recent = store.otp.filter((o) => o.phone === phone && o.purpose === purpose);
  const hourAgo = now - 3600_000;
  const lastHour = recent.filter((o) => new Date(o.created_at).getTime() > hourAgo);
  if (lastHour.length >= OTP_MAX_PER_HOUR) throw new AppError("AUTH_005");
  const last = recent.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  )[0];
  if (last && now - new Date(last.created_at).getTime() < OTP_RESEND_COOLDOWN_SECONDS * 1000) {
    throw new AppError("AUTH_005", {
      retry_after_seconds: Math.ceil(
        (OTP_RESEND_COOLDOWN_SECONDS * 1000 - (now - new Date(last.created_at).getTime())) / 1000,
      ),
    });
  }
  store.otp = store.otp.filter((o) => !(o.phone === phone && o.purpose === purpose));
  if (phone.endsWith("0000")) {
    addSms(store, "otp", phone, "failed", "provider_timeout");
    throw new AppError("SMS_001");
  }
  const challengeId = newId("otp");
  store.otp.push({
    id: challengeId,
    phone,
    code: MOCK_OTP_CODE,
    purpose,
    created_at: nowIso(),
    expires_at: new Date(now + OTP_TTL_SECONDS * 1000).toISOString(),
    attempts: 0,
  });
  addSms(store, "otp", phone, "sent");
  const isAdmin = store.admins.some((a) => a.phone === phone);
  return { challenge_id: challengeId, expires_in: OTP_TTL_SECONDS, is_admin: isAdmin };
}

export function verifyOtp(
  challengeId: string,
  code: string,
  purpose: "login" | "admin_login",
): LoginResult | AdminLoginResult {
  const store = db();
  const challenge = store.otp.find((o) => o.id === challengeId && o.purpose === purpose);
  if (!challenge) throw new AppError("AUTH_003");
  if (new Date(challenge.expires_at).getTime() <= Date.now()) {
    store.otp = store.otp.filter((o) => o.id !== challengeId);
    throw new AppError("AUTH_002");
  }
  if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
    store.otp = store.otp.filter((o) => o.id !== challengeId);
    throw new AppError("AUTH_004");
  }
  if (code !== challenge.code) {
    challenge.attempts += 1;
    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      store.otp = store.otp.filter((o) => o.id !== challengeId);
      throw new AppError("AUTH_004");
    }
    throw new AppError("AUTH_003", {
      attempts_left: OTP_MAX_ATTEMPTS - challenge.attempts,
    });
  }
  store.otp = store.otp.filter((o) => o.id !== challengeId);

  if (purpose === "admin_login") {
    const admin = store.admins.find((a) => a.phone === challenge.phone);
    if (!admin || admin.is_active === false) throw new AppError("AUTH_008");
    const tokens = createAdminSession(store, admin.id);
    store.audit.unshift({
      id: newId("a"),
      admin_id: admin.id,
      actor_name: admin.name,
      action: "admin_login",
      target: admin.id,
      before: null,
      after: "success",
      request_id: newId("req"),
      created_at: nowIso(),
    });
    return { admin, tokens };
  }

  let user = store.users.find((u) => u.phone === challenge.phone);
  let created = false;
  if (!user) {
    user = {
      id: newId("u"),
      phone: challenge.phone,
      display_name: "",
      avatar_url: null,
      bio: null,
      city_id: store.cities[0].id,
      status: "pending_profile",
      joined_at: nowIso(),
      stats: { completed_loans: 0, on_time_returns: 0, late_returns: 0, damages: 0, lost: 0 },
    };
    store.users.push(user);
    created = true;
  }
  if (user.status === "suspended" || user.status === "deactivated") {
    throw new AppError("AUTH_006");
  }
  const tokens = createUserSession(store, user.id);
  return {
    user: toUserMe(store, user),
    onboarded: !created && user.status !== "pending_profile" && Boolean(user.display_name),
    tokens,
  };
}

export function resolveUserSession(accessToken: string | undefined): DbUser | null {
  if (!accessToken) return null;
  const store = db();
  const session = store.sessions.find(
    (s) => s.access_token === accessToken && !s.revoked_at,
  );
  if (!session) return null;
  if (session.access_expires_at <= Date.now()) return null;
  const user = store.users.find((u) => u.id === session.user_id);
  if (!user || user.status === "suspended" || user.status === "deactivated") return null;
  return user;
}

export function requireUserSession(accessToken: string | undefined): DbUser {
  const store = db();
  if (!accessToken) throw new AppError("AUTH_007");
  const session = store.sessions.find((s) => s.access_token === accessToken && !s.revoked_at);
  if (!session || session.access_expires_at <= Date.now()) throw new AppError("AUTH_007");
  const user = store.users.find((u) => u.id === session.user_id);
  if (!user) throw new AppError("AUTH_007");
  if (user.status === "suspended" || user.status === "deactivated") {
    session.revoked_at = nowIso();
    session.revoked_reason = "account_inactive";
    throw new AppError("AUTH_006");
  }
  return user;
}

export function refreshUserSession(refreshToken: string | undefined): {
  user: UserMe;
  tokens: TokenPair;
} {
  const store = db();
  if (!refreshToken) throw new AppError("AUTH_007");
  const session = store.sessions.find((s) => s.refresh_token === refreshToken);
  if (!session) {
    const reused = store.sessions.find((s) =>
      (s.previous_refresh_tokens ?? []).includes(refreshToken),
    );
    if (reused) {
      reused.revoked_at = nowIso();
      reused.revoked_reason = "refresh_reuse";
    }
    throw new AppError("AUTH_007");
  }
  if (session.revoked_at) throw new AppError("AUTH_007");
  if (session.refresh_expires_at <= Date.now()) throw new AppError("AUTH_007");
  const user = store.users.find((u) => u.id === session.user_id);
  if (!user || user.status === "suspended" || user.status === "deactivated") {
    session.revoked_at = nowIso();
    throw new AppError("AUTH_006");
  }
  const tokens: TokenPair = { access: token(), refresh: token() };
  session.previous_refresh_tokens = [
    ...(session.previous_refresh_tokens ?? []),
    session.refresh_token,
  ].slice(-5);
  session.access_token = tokens.access;
  session.refresh_token = tokens.refresh;
  session.access_expires_at = Date.now() + ACCESS_TTL_SECONDS * 1000;
  session.refresh_expires_at = Date.now() + REFRESH_TTL_SECONDS * 1000;
  return { user: toUserMe(store, user), tokens };
}

export function logoutSession(accessToken: string | undefined): void {
  if (!accessToken) return;
  const store = db();
  const session = store.sessions.find((s) => s.access_token === accessToken);
  if (session && !session.revoked_at) {
    session.revoked_at = nowIso();
    session.revoked_reason = "logout";
  }
}

function isActiveAdmin(admin: DbAdmin | undefined): admin is DbAdmin {
  return Boolean(admin && admin.is_active !== false);
}

export function resolveAdminSession(accessToken: string | undefined): DbAdmin | null {
  if (!accessToken) return null;
  const store = db();
  const session = store.adminSessions.find(
    (s) => s.access_token === accessToken && !s.revoked_at,
  );
  if (!session || session.access_expires_at <= Date.now()) return null;
  const admin = store.admins.find((a) => a.id === session.admin_id);
  return isActiveAdmin(admin) ? admin : null;
}

export function requireAdminSession(accessToken: string | undefined): DbAdmin {
  const store = db();
  if (!accessToken) throw new AppError("AUTH_007");
  const session = store.adminSessions.find(
    (s) => s.access_token === accessToken && !s.revoked_at,
  );
  if (!session || session.access_expires_at <= Date.now()) throw new AppError("AUTH_007");
  const admin = store.admins.find((a) => a.id === session.admin_id);
  if (!isActiveAdmin(admin)) throw new AppError("AUTH_007");
  return admin;
}

export function refreshAdminSession(refreshToken: string | undefined): {
  admin: DbAdmin;
  tokens: TokenPair;
} {
  const store = db();
  if (!refreshToken) throw new AppError("AUTH_007");
  const session = store.adminSessions.find((s) => s.refresh_token === refreshToken);
  if (!session || session.revoked_at || session.refresh_expires_at <= Date.now()) {
    throw new AppError("AUTH_007");
  }
  const admin = store.admins.find((a) => a.id === session.admin_id);
  if (!isActiveAdmin(admin)) throw new AppError("AUTH_007");
  const tokens: TokenPair = { access: token(), refresh: token() };
  session.previous_refresh_tokens = [
    ...(session.previous_refresh_tokens ?? []),
    session.refresh_token,
  ].slice(-5);
  session.access_token = tokens.access;
  session.refresh_token = tokens.refresh;
  session.access_expires_at = Date.now() + ACCESS_TTL_SECONDS * 1000;
  session.refresh_expires_at = Date.now() + REFRESH_TTL_SECONDS * 1000;
  return { admin, tokens };
}

export function logoutAdminSession(accessToken: string | undefined): void {
  if (!accessToken) return;
  const store = db();
  const session = store.adminSessions.find((s) => s.access_token === accessToken);
  if (session) session.revoked_at = nowIso();
}

export function revokeAllUserSessions(userId: string, reason: string): void {
  const store = db();
  for (const session of store.sessions) {
    if (session.user_id === userId && !session.revoked_at) {
      session.revoked_at = nowIso();
      session.revoked_reason = reason;
    }
  }
}

export function revokeAllAdminSessions(adminId: string): void {
  const store = db();
  for (const session of store.adminSessions) {
    if (session.admin_id === adminId && !session.revoked_at) {
      session.revoked_at = nowIso();
    }
  }
}

export function userFromId(userId: string): DbUser {
  return findUser(db(), userId);
}
