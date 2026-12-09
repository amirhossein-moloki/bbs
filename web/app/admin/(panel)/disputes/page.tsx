import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/common/pagination";
import { StatusBadge } from "@/components/domain/status-badge";
import { JalaliDate } from "@/components/format/jalali-date";
import { requireAdmin } from "@/lib/server/auth";
import { listAdminDisputes } from "@/server/mock/admin";
import { status } from "@/lib/status";
import { formatNumber, toPersianDigits } from "@/lib/format";

export const metadata: Metadata = { title: "اختلاف‌ها" };
export const dynamic = "force-dynamic";

const STATUSES = [
  { value: "all", label: "همه" },
  { value: "open", label: "باز" },
  { value: "under_review", label: "در حال بررسی" },
  { value: "resolved_no_action", label: "رسیدگی‌شده — بدون جبران" },
  { value: "resolved_compensated", label: "رسیدگی‌شده — با جبران" },
  { value: "closed", label: "بسته" },
];

export default async function AdminDisputesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const admin = await requireAdmin("disputes");
  const params = await searchParams;
  const statusFilter = STATUSES.some((s) => s.value === params.status)
    ? params.status!
    : "open";
  const page = Number(params.page) > 0 ? Number(params.page) : 1;
  const result = listAdminDisputes(admin, { status: statusFilter, page, limit: 20 });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex max-w-2xl flex-col gap-1.5">
          <p className="eyebrow">صف رسیدگی</p>
          <h1 className="type-h2 text-ink">اختلاف‌ها</h1>
          <p className="type-body-sm text-ink-muted">
            پرونده‌ها به ترتیب قدیمی‌ترین نمایش داده می‌شوند تا پرونده‌های معطل زودتر دیده شوند.
          </p>
        </div>
        <p className="type-caption text-ink-muted">
          {formatNumber(result.meta.total)} پرونده
        </p>
      </div>

      <form
        method="get"
        className="flex flex-wrap items-end gap-3 border-y border-border py-4"
        aria-label="فیلتر اختلاف‌ها"
      >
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
      </form>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className="border-b border-border-strong">
              {["پرونده", "کتاب", "نوع", "وضعیت", "مسئول", "قدمت", "ثبت"].map((head) => (
                <th key={head} scope="col" className="type-caption px-3 py-2.5 text-start font-medium text-ink-muted">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.data.length === 0 ? (
              <tr>
                <td colSpan={7} className="type-body-sm px-3 py-10 text-center text-ink-muted">
                  پرونده‌ای با این فیلتر نیست.
                </td>
              </tr>
            ) : (
              result.data.map((dispute) => (
                <tr key={dispute.id} className="border-b border-border hover:bg-surface-muted/60">
                  <td className="px-3 py-3">
                    <Link
                      href={`/admin/disputes/${dispute.id}`}
                      className="type-body-sm font-medium text-ink hover:underline"
                    >
                      {dispute.id}
                    </Link>
                  </td>
                  <td className="type-body-sm px-3 py-3 text-ink">{dispute.book_title}</td>
                  <td className="px-3 py-3">
                    <StatusBadge meta={status.disputeType(dispute.type)} />
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge meta={status.dispute(dispute.status)} />
                  </td>
                  <td className="type-body-sm px-3 py-3 text-ink-muted">
                    {dispute.assignee ?? "بدون مسئول"}
                  </td>
                  <td className="type-caption px-3 py-3 tabular-nums text-ink-muted">
                    {toPersianDigits(dispute.age_days)} روز
                  </td>
                  <td className="type-caption px-3 py-3 text-ink-muted">
                    <JalaliDate value={dispute.created_at} style="short" />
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
        basePath="/admin/disputes"
        params={{ status: statusFilter !== "open" ? statusFilter : undefined }}
      />
    </div>
  );
}
