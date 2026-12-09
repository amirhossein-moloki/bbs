import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { AdminCreateDialog } from "@/components/admin/admin-create-dialog";
import { AdminPromoteUserAction } from "@/components/admin/admin-promote-user-action";
import { ToastProvider } from "@/components/ui/toast";
import { copy } from "@/lib/copy";

const nav = vi.hoisted(() => ({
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

function wrap(ui: ReactNode) {
  return render(<ToastProvider>{ui}</ToastProvider>);
}

beforeEach(() => {
  nav.refresh.mockClear();
});

describe("AdminPromoteUserAction", () => {
  it("promotes an active member to an admin role", async () => {
    const fetchMock = vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >(async () =>
      json(
        {
          id: "adm-1",
          name: "سارا رضایی",
          phone_masked: "0912***4567",
          role: "support",
          is_active: true,
          is_self: false,
          created_at: "2026-12-09T10:00:00Z",
        },
        201,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    wrap(
      <AdminPromoteUserAction
        userId="u-1"
        displayName="سارا رضایی"
        userStatus="active"
        adminAccount={null}
      />,
    );

    await userEvent.click(screen.getByTestId("admin-promote-user"));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();

    await userEvent.selectOptions(
      screen.getByLabelText(copy.admin.adminRoleLabel),
      "dispute_reviewer",
    );
    const confirmButtons = screen.getAllByRole("button", { name: copy.admin.promoteUser });
    await userEvent.click(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() => expect(nav.refresh).toHaveBeenCalled());
    const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/api/v1/admin/admins"));
    expect(call).toBeTruthy();
    expect(JSON.parse(String(call?.[1]?.body))).toMatchObject({
      user_id: "u-1",
      name: "سارا رضایی",
      role: "dispute_reviewer",
    });
  });

  it("disables promotion for suspended users", () => {
    wrap(
      <AdminPromoteUserAction
        userId="u-2"
        displayName="کاربر مسدود"
        userStatus="suspended"
        adminAccount={null}
      />,
    );

    expect(screen.getByTestId("admin-promote-user")).toBeDisabled();
  });

  it("renders self label instead of edit button when viewing own admin account", () => {
    wrap(
      <AdminPromoteUserAction
        userId="u-self"
        displayName="مدیر کل"
        userStatus="active"
        adminAccount={{
          id: "adm-self",
          name: "مدیر کل",
          role: "admin",
          is_active: true,
        }}
        isSelf
      />,
    );

    expect(screen.getByText(copy.admin.selfAccount)).toBeInTheDocument();
    expect(screen.queryByTestId("admin-edit-member-access")).not.toBeInTheDocument();
  });

  it("updates an existing member's admin role", async () => {
    const fetchMock = vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >(async () =>
      json({
        id: "adm-2",
        name: "پشتیبان نمونه",
        phone_masked: "0912***0002",
        role: "admin",
        is_active: true,
        is_self: false,
        created_at: "2026-12-09T10:00:00Z",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    wrap(
      <AdminPromoteUserAction
        userId="u-3"
        displayName="پشتیبان نمونه"
        userStatus="active"
        adminAccount={{
          id: "adm-2",
          name: "پشتیبان نمونه",
          role: "support",
          is_active: true,
        }}
      />,
    );

    await userEvent.click(screen.getByTestId("admin-edit-member-access"));
    await screen.findByRole("dialog");

    await userEvent.selectOptions(screen.getByLabelText(copy.admin.adminRoleLabel), "admin");
    await userEvent.click(screen.getByRole("button", { name: copy.common.save }));

    await waitFor(() => expect(nav.refresh).toHaveBeenCalled());
    const call = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/api/v1/admin/admins/adm-2"),
    );
    expect(call).toBeTruthy();
    expect(call?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(call?.[1]?.body))).toMatchObject({
      name: "پشتیبان نمونه",
      role: "admin",
      is_active: true,
    });
  });
});

describe("AdminCreateDialog", () => {
  it("validates phone, submits new admin by phone, and handles 409 conflict", async () => {
    let postAttempt = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/v1/admin/users")) {
        return json({ data: [], meta: { page: 1, limit: 8, total: 0, has_next: false } });
      }
      if (url.endsWith("/api/v1/admin/admins") && init?.method === "POST") {
        postAttempt += 1;
        if (postAttempt === 1) {
          return json(
            {
              error: {
                code: "CONFLICT_001",
                message: "عملیات با وضعیت فعلی تناقض دارد.",
                request_id: "req-1",
              },
            },
            409,
          );
        }
        return json(
          {
            id: "adm-3",
            name: "مریم کریمی",
            phone_masked: "0912***4455",
            role: "support",
            is_active: true,
            is_self: false,
            created_at: "2026-12-09T10:00:00Z",
          },
          201,
        );
      }
      return json({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    wrap(<AdminCreateDialog />);

    await userEvent.click(screen.getByTestId("admin-create-trigger"));
    await screen.findByRole("dialog");

    await userEvent.click(screen.getByRole("tab", { name: copy.admin.tabByPhone }));

    await userEvent.type(screen.getByLabelText("شمارهٔ موبایل"), "123");
    await userEvent.type(screen.getByLabelText(copy.admin.adminNameLabel), "مریم کریمی");
    const submitButtons = screen.getAllByRole("button", { name: copy.admin.addAdmin });
    await userEvent.click(submitButtons[submitButtons.length - 1]);

    expect(await screen.findByText(copy.auth.invalidPhone)).toBeInTheDocument();

    const phoneInput = screen.getByLabelText("شمارهٔ موبایل");
    await userEvent.clear(phoneInput);
    await userEvent.type(phoneInput, "09123334455");
    await userEvent.click(submitButtons[submitButtons.length - 1]);

    expect(await screen.findByText(copy.admin.duplicatePhoneError)).toBeInTheDocument();

    await userEvent.click(submitButtons[submitButtons.length - 1]);
    await waitFor(() => expect(nav.refresh).toHaveBeenCalled());
  });
});
