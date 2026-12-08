import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { resetDb } from "@/server/mock/db";
import {
  requestOtp,
  requireAdminSession,
  requireUserSession,
  verifyOtp,
} from "@/server/mock/auth";

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    if (error instanceof AppError) return error.code;
    throw error;
  }
  throw new Error("expected AppError");
}

beforeEach(() => {
  resetDb();
});

describe("user OTP login", () => {
  it("verifies the mock code and starts a session", () => {
    const challenge = requestOtp("09121234567", "login");
    expect(challenge.is_admin).toBe(false);
    expect(challenge.expires_in).toBe(120);

    const result = verifyOtp(challenge.challenge_id, "123456", "login");
    if (!("user" in result)) throw new Error("expected user login");
    expect(result.user.phone).toBe("09121234567");
    expect(result.onboarded).toBe(true);
    expect(requireUserSession(result.tokens.access).phone).toBe("09121234567");
  });

  it("creates a pending-profile account for a brand new phone", () => {
    const challenge = requestOtp("09121234001", "login");
    const result = verifyOtp(challenge.challenge_id, "123456", "login");
    if (!("user" in result)) throw new Error("expected user login");
    expect(result.user.status).toBe("pending_profile");
    expect(result.onboarded).toBe(false);
  });

  it("reports remaining attempts for a wrong code", () => {
    const challenge = requestOtp("09121234567", "login");
    try {
      verifyOtp(challenge.challenge_id, "000000", "login");
      throw new Error("expected AUTH_003");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("AUTH_003");
      expect((error as AppError).details?.attempts_left).toBe(4);
    }
  });

  it("locks the challenge after five wrong attempts", () => {
    const challenge = requestOtp("09121234567", "login");
    for (let i = 0; i < 4; i += 1) {
      expect(codeOf(() => verifyOtp(challenge.challenge_id, "000000", "login"))).toBe("AUTH_003");
    }
    expect(codeOf(() => verifyOtp(challenge.challenge_id, "000000", "login"))).toBe("AUTH_004");
    expect(codeOf(() => verifyOtp(challenge.challenge_id, "123456", "login"))).toBe("AUTH_003");
  });

  it("blocks suspended accounts", () => {
    const challenge = requestOtp("09129998877", "login");
    expect(codeOf(() => verifyOtp(challenge.challenge_id, "123456", "login"))).toBe("AUTH_006");
  });

  it("enforces the resend cooldown and the SMS failure phone", () => {
    requestOtp("09121234567", "login");
    expect(codeOf(() => requestOtp("09121234567", "login"))).toBe("AUTH_005");
    expect(codeOf(() => requestOtp("09121230000", "login"))).toBe("SMS_001");
  });
});

describe("admin OTP login", () => {
  it("logs an admin in and exposes the admin session", () => {
    const challenge = requestOtp("09120000001", "admin_login");
    expect(challenge.is_admin).toBe(true);
    const result = verifyOtp(challenge.challenge_id, "123456", "admin_login");
    if (!("admin" in result)) throw new Error("expected admin login");
    expect(result.admin.role).toBe("admin");
    expect(requireAdminSession(result.tokens.access).role).toBe("admin");
  });

  it("refuses a non-admin phone", () => {
    const challenge = requestOtp("09121234567", "admin_login");
    expect(codeOf(() => verifyOtp(challenge.challenge_id, "123456", "admin_login"))).toBe(
      "AUTH_008",
    );
  });

  it("flags support and reviewer accounts with their roles", () => {
    const support = verifyOtp(
      requestOtp("09120000002", "admin_login").challenge_id,
      "123456",
      "admin_login",
    );
    const reviewer = verifyOtp(
      requestOtp("09120000003", "admin_login").challenge_id,
      "123456",
      "admin_login",
    );
    if (!("admin" in support) || !("admin" in reviewer)) throw new Error("expected admins");
    expect(support.admin.role).toBe("support");
    expect(reviewer.admin.role).toBe("dispute_reviewer");
  });
});
