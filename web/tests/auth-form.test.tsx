import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthForm } from "@/components/auth/auth-form";
import { copy } from "@/lib/copy";

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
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

function mockFetch(verify: unknown, status = 200) {
  return vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
    async (input) => {
      const url = String(input);
      if (url.endsWith("/auth/otp/request")) {
        return json({ challenge_id: "ch-1", expires_in: 120, is_admin: false });
      }
      if (url.endsWith("/auth/otp/verify")) {
        return json(verify, status);
      }
      return json({}, 404);
    },
  );
}

async function enterCode(code: string) {
  const group = await screen.findByRole("group", { name: "کد ورود" });
  const first = group.querySelector("input")!;
  fireEvent.paste(first, {
    clipboardData: { getData: () => code },
  });
}

beforeEach(() => {
  nav.push.mockClear();
  nav.refresh.mockClear();
});

describe("AuthForm", () => {
  it("rejects an invalid phone before calling the API", async () => {
    const fetchMock = mockFetch({});
    vi.stubGlobal("fetch", fetchMock);
    render(<AuthForm next="/dashboard" />);

    await userEvent.type(screen.getByLabelText(copy.auth.phoneLabel), "123");
    await userEvent.click(screen.getByRole("button", { name: new RegExp(copy.auth.sendCode) }));

    expect(await screen.findByText(copy.auth.invalidPhone)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("redirects a suspended account to /suspended on AUTH_006", async () => {
    const fetchMock = mockFetch(
      {
        error: {
          code: "AUTH_006",
          message: "حساب شما غیرفعال است.",
          request_id: "req-1",
        },
      },
      403,
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<AuthForm next="/dashboard" />);

    await userEvent.type(screen.getByLabelText(copy.auth.phoneLabel), "09129998877");
    await userEvent.click(screen.getByRole("button", { name: new RegExp(copy.auth.sendCode) }));

    await enterCode("123456");

    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/suspended"));
  });

  it("continues to onboarding when the profile is incomplete", async () => {
    const fetchMock = mockFetch({
      user: { id: "u1", phone: "09121234567", status: "pending_profile" },
      onboarded: false,
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<AuthForm next="/loans" />);

    await userEvent.type(screen.getByLabelText(copy.auth.phoneLabel), "09121234567");
    await userEvent.click(screen.getByRole("button", { name: new RegExp(copy.auth.sendCode) }));

    await enterCode("123456");

    await waitFor(() =>
      expect(nav.push).toHaveBeenCalledWith("/onboarding?next=%2Floans"),
    );
  });

  it("verifies the complete code when digits are typed one by one", async () => {
    const fetchMock = mockFetch({
      user: { id: "u1", phone: "09121234567", status: "active" },
      onboarded: true,
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<AuthForm next="/dashboard" />);

    await userEvent.type(screen.getByLabelText(copy.auth.phoneLabel), "09121234567");
    await userEvent.click(screen.getByRole("button", { name: new RegExp(copy.auth.sendCode) }));

    const group = await screen.findByRole("group", { name: "کد ورود" });
    const inputs = Array.from(group.querySelectorAll("input"));
    for (const [index, digit] of Array.from("987654").entries()) {
      fireEvent.change(inputs[index], { target: { value: digit } });
    }

    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/dashboard"));
    const verifyCall = fetchMock.mock.calls.find(([input]) =>
      String(input).endsWith("/auth/otp/verify"),
    );
    expect(JSON.parse(String(verifyCall?.[1]?.body))).toMatchObject({ code: "987654" });
  });
});
