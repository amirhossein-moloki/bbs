import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/common/pagination";
import { StatusBadge } from "@/components/domain/status-badge";
import { JalaliDate } from "@/components/format/jalali-date";
import { requireAdmin } from "@/lib/server/auth";
import { listSmsLogs } from "@/server/mock/admin";
import { status } from "@/lib/status";

export const metadata: Metadata = { title: "گزارش پیامک" };
export const dynamic = "force-dynamic";

const TYPES = [
  { value: "all", label: "همه" },
  { value: "otp", label: "کد ورود" },
  { value: "handover", label: "کد تحویل" },
  { value: "return", label: "کد بازگشت" },
  { value: "other", label: "سایر" },
];

const STATUSES = [
  { value: "all", label: "همه" },
  { value: "sent", label: "ارسال‌شده" },
  { value: "failed", label: "ناموفق" },
];

export default async function AdminSmsLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; status?: string; page?: string }>;
}) {
  const admin = await requireAdmin("sms");
  const params = await searchParams;
  const typeFilter = TYPES.some((t) => t.value === params.type) ? params.type! : "all";
  const statusFilter = STATUSES.some((s) => s.value === params.status)
    ? params.status!
    : "all";
  const page = Number(params.page) > 0 ? Number(params.page) : 1;
  const result = listSmsLogs(admin, { type: typeFilter, status: statusFilter, page, limit: 30 });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <p className="eyebrow">فرادادهٔ ارسال</p>
        <h1 className="type-h2 text-ink">گزارش پیامک</h1>
        <p className="type-body-sm text-ink-muted">
          فقط فرادادهٔ ارسال ثبت می‌شود؛ متن پیام و کدها هرگز ذخیره یا نمایش داده نمی‌شوند.
        </p>
      </div>

      <form
        method="get"
        className="flex flex-wrap items-end gap-3 border-y border-border py-4"
        aria-label="فیلتر گزارش پیامک"
      >
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">نوع</span>
          <select
            name="type"
            defaultValue={typeFilter}
            className="type-body-sm h-11 rounded-sm border border-border bg-surface ps-3 pe-7 text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
          >
            {TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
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
        {typeFilter !== "all" || statusFilter !== "all" ? (
          <Link href="/admin/sms-logs" className="type-body-sm pb-3.5 text-ink-muted hover:text-ink">
            پاک‌کردن
          </Link>
        ) : null}
      </form>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className="border-b border-border-strong">
              {["تاریخ", "نوع", "وضعیت", "گیرنده", "شناسهٔ ارائه‌دهنده", "خطا"].map((head) => (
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
                  ردیفی با این فیلتر وجود ندارد.
                </td>
              </tr>
            ) : (
              result.data.map((entry) => (
                <tr key={entry.id} className="border-b border-border">
                  <td className="type-caption whitespace-nowrap px-3 py-3 text-ink-muted">
                    <JalaliDate value={entry.created_at} style="datetime" />
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge meta={status.smsType(entry.type)} />
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge meta={status.smsStatus(entry.status)} />
                  </td>
                  <td className="type-body-sm px-3 py-3 text-ink" dir="ltr">
                    {entry.phone_masked}
                  </td>
                  <td className="type-caption px-3 py-3 text-ink-muted" dir="ltr">
                    {entry.provider_ref}
                  </td>
                  <td className="type-caption px-3 py-3 text-ink-muted" dir="ltr">
                    {entry.error_category ?? "—"}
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
        basePath="/admin/sms-logs"
        params={{
          type: typeFilter !== "all" ? typeFilter : undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
        }}
      />
    </div>
  );
}
