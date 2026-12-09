import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthForm } from "@/components/auth/auth-form";
import { BookForm } from "@/components/domain/book-form";
import { LoanActionsPanel } from "@/components/domain/loan-actions-panel";
import { ToastProvider } from "@/components/ui/toast";
import { paymentNavigationTarget } from "@/lib/payment";
import { status } from "@/lib/status";
import { safeNextPath } from "@/lib/validation";
import type { LoanDetail } from "@/lib/types";

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => nav,
}));

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function sampleLoan(overrides: Partial<LoanDetail> = {}): LoanDetail {
  return {
    id: "loan-1",
    status: "awaiting_handover",
    role: "borrower",
    book: { id: "book-1", title: "کتاب آزمون", author: "نویسنده", cover_url: null },
    counterparty: {
      id: "owner-1",
      display_name: "صاحب کتاب",
      avatar_url: null,
      avg_rating: 5,
      city: { id: 1, name_fa: "تهران" },
    },
    counterparty_phone: null,
    my_phone_shared: false,
    payment: {
      amount_irr: 200_000,
      fund_share_irr: 150_000,
      platform_share_irr: 50_000,
      status: "paid",
      deadline_at: "2026-12-10T10:00:00Z",
      paid_at: "2026-12-09T10:00:00Z",
      reference: "mock-123",
    },
    refund_status: "none",
    due_date: null,
    overdue_days: 0,
    handover_at: null,
    returned_at: null,
    renewal_status: "none",
    renewal_count: 0,
    can_request_renewal: false,
    code: null,
    events: [],
    actions: ["cancel", "share_phone"],
    my_rating_submitted: false,
    can_rate: false,
    dispute: null,
    can_create_dispute: false,
    conversation_id: "conv-1",
    next_action: null,
    created_at: "2026-12-09T09:00:00Z",
    ...overrides,
  };
}

beforeEach(() => {
  nav.push.mockClear();
  nav.refresh.mockClear();
  nav.back.mockClear();
});

describe("E2E bug regressions", () => {
  it("BUG-02: routes mock payment init to /payment/mock and external Zibal URLs externally", () => {
    expect(
      paymentNavigationTarget("loan-42", {
        payment_id: "pay-99",
        redirect_url: "http://localhost:8080/api/v1/payments/callback?trackId=mock-abc",
      }),
    ).toEqual({
      mode: "internal",
      url: "/payment/mock?loan=loan-42&payment=pay-99",
    });

    expect(
      paymentNavigationTarget("loan-42", {
        payment_id: "pay-99",
        redirect_url: "https://gateway.zibal.ir/start/123456",
      }),
    ).toEqual({
      mode: "external",
      url: "https://gateway.zibal.ir/start/123456",
    });
  });

  it("BUG-03: sanitizes ?next= paths and blocks open redirects", () => {
    expect(safeNextPath("/requests?tab=incoming", "/dashboard")).toBe("/requests?tab=incoming");
    expect(safeNextPath("//evil.example/phish", "/dashboard")).toBe("/dashboard");
    expect(safeNextPath("https://evil.example", "/dashboard")).toBe("/dashboard");
    expect(safeNextPath("/\\evil", "/dashboard")).toBe("/dashboard");
    expect(safeNextPath(null, "/admin")).toBe("/admin");
  });

  it("BUG-01: BookForm only offers backend-supported 15 and 30 day durations", () => {
    render(
      <ToastProvider>
        <BookForm
          mode="create"
          cities={[{ id: 1, name_fa: "تهران" }]}
          categories={[{ id: 1, name_fa: "رمان" }]}
          defaults={{ city_id: 1, max_images: 3, max_value_irr: 500_000_000 }}
        />
      </ToastProvider>,
    );

    const radios = screen.getAllByRole("radio");
    expect(radios.map((node) => (node as HTMLInputElement).value)).toEqual(["15", "30"]);
  });

  it("BUG-08 & BUG-21: LoanActionsPanel reads `{ shared }` on share-phone and sends enum reason on cancel", async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
      async (input) => {
        const url = String(input);
        if (url.endsWith("/share-phone")) return json({ shared: true });
        if (url.endsWith("/cancel")) return json({ status: "cancelled", refund_status: "completed" });
        return json({}, 404);
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <ToastProvider>
        <LoanActionsPanel loan={sampleLoan()} />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "اشتراک شمارهٔ تماس" }));
    await userEvent.click(screen.getByRole("button", { name: "اشتراک شماره" }));

    expect(
      await screen.findByText("شمارهٔ شما با طرف مقابل به اشتراک گذاشته شد."),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "انصراف از امانت" }));
    await userEvent.type(screen.getByLabelText("توضیح تکمیلی (اختیاری)"), "تغییر برنامه");
    await userEvent.click(screen.getByRole("button", { name: "لغو امانت" }));

    await waitFor(() => {
      const cancelCall = fetchMock.mock.calls.find(([input]) =>
        String(input).endsWith("/cancel"),
      );
      expect(cancelCall).toBeDefined();
      expect(JSON.parse(String(cancelCall?.[1]?.body))).toEqual({
        reason: "mutual",
        note: "تغییر برنامه",
      });
    });
  });

  it("BUG-12: AuthForm guards duplicate OTP verify calls and formats retry_after_seconds", async () => {
    let resolveVerify!: (res: Response) => void;
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
      (input) => {
        const url = String(input);
        if (url.endsWith("/auth/otp/request")) {
          return Promise.resolve(
            json(
              {
                error: {
                  code: "AUTH_005",
                  message: "درخواست بیش از حد؛ کمی بعد تلاش کنید.",
                  details: { retry_after_seconds: 120 },
                  request_id: "r-1",
                },
              },
              429,
            ),
          );
        }
        return Promise.resolve(json({}, 404));
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const { unmount } = render(<AuthForm next="/dashboard" />);
    await userEvent.type(screen.getByLabelText("شمارهٔ موبایل"), "09121234567");
    await userEvent.click(screen.getByRole("button", { name: /دریافت کد/ }));

    expect(await screen.findByText(/۲ دقیقه دیگر/)).toBeInTheDocument();
    unmount();

    const verifyFetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>((input) => {
      const url = String(input);
      if (url.endsWith("/auth/otp/request")) {
        return Promise.resolve(json({ challenge_id: "ch-2", expires_in: 120 }));
      }
      if (url.endsWith("/auth/otp/verify")) {
        return new Promise((resolve) => {
          resolveVerify = resolve;
        });
      }
      return Promise.resolve(json({}, 404));
    });
    vi.stubGlobal("fetch", verifyFetchMock);

    render(<AuthForm next="/requests" />);
    await userEvent.type(screen.getByLabelText("شمارهٔ موبایل"), "09121234567");
    await userEvent.click(screen.getByRole("button", { name: /دریافت کد/ }));

    const group = await screen.findByRole("group", { name: "کد ورود" });
    const first = group.querySelector("input")!;
    fireEvent.paste(first, { clipboardData: { getData: () => "000000" } });
    fireEvent.submit(first.closest("form")!);

    const verifyCalls = verifyFetchMock.mock.calls.filter(([input]) =>
      String(input).endsWith("/auth/otp/verify"),
    );
    expect(verifyCalls).toHaveLength(1);

    resolveVerify(
      json({
        user: { id: "u1", phone: "09121234567", status: "active" },
        onboarded: true,
      }),
    );
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/requests"));
  });

  it("BUG-22: formats refunded payment and refund statuses distinctly", () => {
    expect(status.payment("refunded").label).toBe("بازپرداخت‌شده");
    expect(status.refund("refunded").label).toBe("وجه بازگردانده شد");
  });
});
