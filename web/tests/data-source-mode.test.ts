import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { paymentNavigationTarget } from "@/lib/payment";
import { apiMode, isMockMode, ServerApiError } from "@/lib/server/api";
import { getBookDetail, listCities, listPublicBooks } from "@/lib/server/data";
import {
  createAdminAccount,
  listAdminAccounts,
  updateAdminAccount,
} from "@/server/mock/admin";
import { MOCK_OTP_CODE, requestOtp, verifyOtp } from "@/server/mock/auth";
import { getDb, id, resetDb } from "@/server/mock/db";

const PREV_MODE = process.env.BSS_API_MODE;

beforeEach(() => {
  resetDb();
});

afterEach(() => {
  if (PREV_MODE === undefined) {
    delete process.env.BSS_API_MODE;
  } else {
    process.env.BSS_API_MODE = PREV_MODE;
  }
  vi.unstubAllGlobals();
});

function catchCode(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    if (error && typeof error === "object" && "code" in error) {
      return String((error as { code: unknown }).code);
    }
    throw error;
  }
  throw new Error("Expected AppError to be thrown");
}

describe("BSS_API_MODE data-source switch", () => {
  it("defaults to api mode and enables mock mode dynamically via BSS_API_MODE", () => {
    delete process.env.BSS_API_MODE;
    expect(apiMode()).toBe("api");
    expect(isMockMode()).toBe(false);

    process.env.BSS_API_MODE = "  MOCK ";
    expect(apiMode()).toBe("mock");
    expect(isMockMode()).toBe(true);

    process.env.BSS_API_MODE = "api";
    expect(apiMode()).toBe("api");
    expect(isMockMode()).toBe(false);
  });

  it("serves SSR data loaders from local mock without network fetch in mock mode", async () => {
    process.env.BSS_API_MODE = "mock";
    const fetchSpy = vi.fn(() => Promise.reject(new Error("network call forbidden in mock mode")));
    vi.stubGlobal("fetch", fetchSpy);

    const cities = await listCities();
    expect(cities.length).toBeGreaterThan(0);

    const books = await listPublicBooks({});
    expect(books.data.length).toBeGreaterThan(0);

    await expect(getBookDetail("nonexistent-book")).rejects.toThrowError(ServerApiError);
    await expect(getBookDetail("nonexistent-book")).rejects.toMatchObject({
      status: 404,
      code: "BOOK_007",
    });

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("supports admin CRUD, self/last-admin guards, and deactivated admin blocking in mock mode", () => {
    const rootAdmin = getDb().admins.find((a) => a.id === id("ad", 1))!;
    const supportAdmin = getDb().admins.find((a) => a.id === id("ad", 2))!;

    const initial = listAdminAccounts(rootAdmin, {});
    expect(initial.meta.total).toBe(3);
    expect(initial.data.find((a) => a.id === rootAdmin.id)?.is_self).toBe(true);

    const created = createAdminAccount(rootAdmin, {
      phone: "09125554433",
      name: "مدیر آزمایشی",
      role: "support",
    });
    expect(created.role).toBe("support");
    expect(created.is_active).toBe(true);

    expect(
      catchCode(() =>
        createAdminAccount(rootAdmin, {
          phone: "09125554433",
          name: "تکراری",
          role: "support",
        }),
      ),
    ).toBe("CONFLICT_001");

    expect(
      catchCode(() =>
        updateAdminAccount(rootAdmin, rootAdmin.id, { is_active: false }),
      ),
    ).toBe("CONFLICT_001");
    expect(
      catchCode(() =>
        updateAdminAccount(rootAdmin, rootAdmin.id, { role: "support" }),
      ),
    ).toBe("CONFLICT_001");

    const promotedSupport = updateAdminAccount(rootAdmin, supportAdmin.id, {
      role: "admin",
    });
    expect(promotedSupport.role).toBe("admin");

    const disabledCreated = updateAdminAccount(rootAdmin, created.id, {
      is_active: false,
    });
    expect(disabledCreated.is_active).toBe(false);

    const challenge = requestOtp("09125554433", "admin_login");
    expect(
      catchCode(() =>
        verifyOtp(challenge.challenge_id, MOCK_OTP_CODE, "admin_login"),
      ),
    ).toBe("AUTH_008");
  });

  it("treats relative /payment/mock redirect URLs as internal gateway targets", () => {
    expect(
      paymentNavigationTarget("loan-1", {
        payment_id: "pay-1",
        redirect_url: "/payment/mock?loan=loan-1&payment=pay-1",
      }),
    ).toEqual({
      mode: "internal",
      url: "/payment/mock?loan=loan-1&payment=pay-1",
    });
  });
});
