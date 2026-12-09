import type { Metadata } from "next";
import Link from "next/link";
import { AdminAccountActions } from "@/components/admin/admin-account-actions";
import { AdminCreateDialog } from "@/components/admin/admin-create-dialog";
import { Pagination } from "@/components/common/pagination";
import { JalaliDate } from "@/components/format/jalali-date";
import { Badge } from "@/components/ui/badge";
import { copy } from "@/lib/copy";
import { formatNumber } from "@/lib/format";
import { requireAdmin } from "@/lib/server/auth";
import { listAdminAccounts } from "@/lib/server/data";
import { status } from "@/lib/status";

export const metadata: Metadata = { title: "مدیران" };
export const dynamic = "force-dynamic";

const ROLES = [
  { value: "all", label: "همه" },
  { value: "admin", label: status.adminRole("admin") },
  { value: "support", label: status.adminRole("support") },
  { value: "dispute_reviewer", label: status.adminRole("dispute_reviewer") },
];

const ACTIVE_FILTERS = [
  { value: "all", label: "همه" },
  { value: "true", label: "فعال" },
  { value: "false", label: "غیرفعال" },
];

export default async function AdminAdminsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; is_active?: string; page?: string }>;
}) {
  await requireAdmin("admins");
  const params = await searchParams;
  const q = params.q ?? "";
  const roleFilter = ROLES.some((item) => item.value === params.role)
    ? params.role!
    : "all";
  const activeFilter = ACTIVE_FILTERS.some((item) => item.value === params.is_active)
    ? params.is_active!
    : "all";
  const page = Number(params.page) > 0 ? Number(params.page) : 1;

  const result = await listAdminAccounts({
    q: q || undefined,
    role: roleFilter,
    is_active: activeFilter,
    page,
    limit: 20,
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <p className="eyebrow">دسترسی‌ها</p>
          <h1 className="type-h2 text-ink">{copy.admin.admins}</h1>
          <p className="type-body-sm text-ink-muted">{copy.admin.adminsSubtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="type-caption text-ink-muted">
            {formatNumber(result.meta.total)} مدیر
          </p>
          <AdminCreateDialog />
        </div>
      </div>

      <form
        method="get"
        className="flex flex-wrap items-end gap-3 border-y border-border py-4"
        aria-label="جست‌وجوی مدیران"
      >
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">جست‌وجو (نام، شماره، شناسه)</span>
          <input
            name="q"
            defaultValue={q}
            className="type-body-sm h-11 w-full rounded-sm border border-border bg-surface px-3 text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus sm:w-64"
            placeholder="مثلاً ۰۹۱۲ یا مریم"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">نقش</span>
          <select
            name="role"
            defaultValue={roleFilter}
            className="type-body-sm h-11 rounded-sm border border-border bg-surface ps-3 pe-7 text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
          >
            {ROLES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">وضعیت</span>
          <select
            name="is_active"
            defaultValue={activeFilter}
            className="type-body-sm h-11 rounded-sm border border-border bg-surface ps-3 pe-7 text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
          >
            {ACTIVE_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="type-body-sm h-11 rounded-sm bg-primary px-4 text-on-primary hover:bg-primary-hover"
        >
          اعمال
        </button>
        {q || roleFilter !== "all" || activeFilter !== "all" ? (
          <Link href="/admin/admins" className="type-body-sm pb-3.5 text-ink-muted hover:text-ink">
            پاک‌کردن
          </Link>
        ) : null}
      </form>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className="border-b border-border-strong">
              {["نام", "شمارهٔ موبایل", "نقش", "وضعیت", "تاریخ ثبت", "اقدامات"].map((head) => (
                <th
                  key={head}
                  scope="col"
                  className="type-caption px-3 py-2.5 text-start font-medium text-ink-muted"
                >
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.data.length === 0 ? (
              <tr>
                <td colSpan={6} className="type-body-sm px-3 py-10 text-center text-ink-muted">
                  {copy.admin.emptyAdmins}
                </td>
              </tr>
            ) : (
              result.data.map((item) => (
                <tr key={item.id} className="border-b border-border hover:bg-surface-muted/60">
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="type-body-sm font-medium text-ink">{item.name}</span>
                      {item.is_self ? <Badge tone="info">شما</Badge> : null}
                    </div>
                    <p className="type-caption max-w-[140px] truncate text-ink-subtle" dir="ltr" title={item.id}>
                      {item.id}
                    </p>
                  </td>
                  <td className="type-body-sm px-3 py-3 text-ink" dir="ltr">
                    {item.phone_masked}
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={item.role === "admin" ? "primary" : "neutral"}>
                      {status.adminRole(item.role)}
                    </Badge>
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={item.is_active ? "success" : "neutral"}>
                      {item.is_active ? "فعال" : "غیرفعال"}
                    </Badge>
                  </td>
                  <td className="type-caption px-3 py-3 text-ink-muted">
                    <JalaliDate value={item.created_at} style="short" />
                  </td>
                  <td className="px-3 py-3">
                    <AdminAccountActions account={item} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={result.meta.page}
        total={result.meta.total}
        limit={result.meta.limit}
        hasNext={result.meta.has_next}
        basePath="/admin/admins"
        params={{
          q: q || undefined,
          role: roleFilter !== "all" ? roleFilter : undefined,
          is_active: activeFilter !== "all" ? activeFilter : undefined,
        }}
      />
    </div>
  );
}
