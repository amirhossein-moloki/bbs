import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/common/pagination";
import { StatusBadge } from "@/components/domain/status-badge";
import { JalaliDate } from "@/components/format/jalali-date";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/server/auth";
import { listAdminUsers } from "@/lib/server/data";
import { status } from "@/lib/status";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "کاربران" };
export const dynamic = "force-dynamic";

const STATUSES = [
  { value: "all", label: "همه" },
  { value: "active", label: "فعال" },
  { value: "pending_profile", label: "پروفایل ناقص" },
  { value: "suspended", label: "مسدود" },
  { value: "deactivated", label: "غیرفعال" },
];

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const admin = await requireAdmin("users");
  const params = await searchParams;
  const q = params.q ?? "";
  const statusFilter = STATUSES.some((s) => s.value === params.status)
    ? params.status!
    : "all";
  const page = Number(params.page) > 0 ? Number(params.page) : 1;
  const result = await listAdminUsers({ q, status: statusFilter, page, limit: 20 });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <p className="eyebrow">فهرست</p>
          <h1 className="type-h2 text-ink">کاربران</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="type-caption text-ink-muted">
            {formatNumber(result.meta.total)} کاربر
          </p>
          {admin.role === "admin" ? (
            <Link
              href="/admin/admins"
              className="type-body-sm rounded-sm border border-border-strong/50 bg-surface px-3.5 py-2 text-ink hover:bg-surface-muted"
            >
              مدیریت مدیران
            </Link>
          ) : null}
        </div>
      </div>

      <form
        method="get"
        className="flex flex-wrap items-end gap-3 border-y border-border py-4"
        aria-label="جست‌وجوی کاربران"
      >
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">جست‌وجو (نام، شماره، شناسه)</span>
          <input
            name="q"
            defaultValue={q}
            className="type-body-sm h-11 w-full rounded-sm border border-border bg-surface px-3 text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus sm:w-64"
            placeholder="مثلاً ۰۹۱۲ یا سارا"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">وضعیت</span>
          <select
            name="status"
            defaultValue={statusFilter}
            className="type-body-sm h-11 rounded-sm border border-border bg-surface ps-3 pe-7 text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
          >
            {STATUSES.map((option) => (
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
        {q || statusFilter !== "all" ? (
          <Link href="/admin/users" className="type-body-sm pb-3.5 text-ink-muted hover:text-ink">
            پاک‌کردن
          </Link>
        ) : null}
      </form>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className="border-b border-border-strong">
              {["کاربر", "شمارهٔ موبایل", "شهر", "عضویت", "امانت‌ها", "وضعیت"].map((head) => (
                <th key={head} scope="col" className="type-caption px-3 py-2.5 text-start font-medium text-ink-muted">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.data.length === 0 ? (
              <tr>
                <td colSpan={6} className="type-body-sm px-3 py-10 text-center text-ink-muted">
                  کاربری با این فیلتر یافت نشد.
                </td>
              </tr>
            ) : (
              result.data.map((user) => (
                <tr key={user.id} className="border-b border-border hover:bg-surface-muted/60">
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/users/${user.id}`} className="type-body-sm font-medium text-ink hover:underline">
                        {user.display_name}
                      </Link>
                      {user.admin_account ? (
                        <Badge tone={user.admin_account.is_active ? "primary" : "neutral"}>
                          {status.adminRole(user.admin_account.role)}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="type-caption max-w-[140px] truncate text-ink-subtle" dir="ltr" title={user.id}>
                      {user.id}
                    </p>
                  </td>
                  <td className="type-body-sm px-3 py-3 text-ink" dir="ltr">
                    {user.phone_masked}
                  </td>
                  <td className="type-body-sm px-3 py-3 text-ink">{user.city.name_fa}</td>
                  <td className="type-caption px-3 py-3 text-ink-muted">
                    <JalaliDate value={user.joined_at} style="short" />
                  </td>
                  <td className="type-body-sm px-3 py-3 tabular-nums text-ink">
                    {user.loans_count.toLocaleString("fa-IR")}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge meta={status.user(user.status)} />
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
        basePath="/admin/users"
        params={{ q: q || undefined, status: statusFilter !== "all" ? statusFilter : undefined }}
      />
    </div>
  );
}
