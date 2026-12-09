import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/common/pagination";
import { StatusBadge } from "@/components/domain/status-badge";
import { JalaliDate } from "@/components/format/jalali-date";
import { requireAdmin } from "@/lib/server/auth";
import { listAdminLoans } from "@/server/mock/admin";
import { status } from "@/lib/status";
import { formatNumber, toPersianDigits } from "@/lib/format";

export const metadata: Metadata = { title: "امانت‌ها" };
export const dynamic = "force-dynamic";

const STATUSES = [
  { value: "all", label: "همه" },
  { value: "open", label: "در جریان" },
  { value: "overdue", label: "دیرکرد" },
  { value: "awaiting_payment", label: "در انتظار پرداخت" },
  { value: "awaiting_handover", label: "در انتظار تحویل" },
  { value: "active", label: "در امانت" },
  { value: "completed", label: "تکمیل‌شده" },
  { value: "cancelled", label: "لغوشده" },
  { value: "expired", label: "منقضی‌شده" },
];

export default async function AdminLoansPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const admin = await requireAdmin("loans");
  const params = await searchParams;
  const q = params.q ?? "";
  const statusFilter = STATUSES.some((s) => s.value === params.status)
    ? params.status!
    : "all";
  const page = Number(params.page) > 0 ? Number(params.page) : 1;
  const result = listAdminLoans(admin, { q, status: statusFilter, page, limit: 20 });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <p className="eyebrow">فهرست</p>
          <h1 className="type-h2 text-ink">امانت‌ها</h1>
        </div>
        <p className="type-caption text-ink-muted">
          {formatNumber(result.meta.total)} امانت
        </p>
      </div>

      <form
        method="get"
        className="flex flex-wrap items-end gap-3 border-y border-border py-4"
        aria-label="جست‌وجوی امانت‌ها"
      >
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">جست‌وجو (کتاب، صاحب، کتاب‌گیرنده)</span>
          <input
            name="q"
            defaultValue={q}
            className="type-body-sm h-11 w-full rounded-sm border border-border bg-surface px-3 text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus sm:w-64"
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
          <Link href="/admin/loans" className="type-body-sm pb-3.5 text-ink-muted hover:text-ink">
            پاک‌کردن
          </Link>
        ) : null}
      </form>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[660px] border-collapse">
          <thead>
            <tr className="border-b border-border-strong">
              {["کتاب", "صاحب", "کتاب‌گیرنده", "وضعیت", "مهلت بازگشت", "ثبت"].map((head) => (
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
                  امانتی با این فیلتر یافت نشد.
                </td>
              </tr>
            ) : (
              result.data.map((loan) => (
                <tr key={loan.id} className="border-b border-border hover:bg-surface-muted/60">
                  <td className="px-3 py-3">
                    <Link href={`/admin/loans/${loan.id}`} className="type-body-sm font-medium text-ink hover:underline">
                      {loan.book_title}
                    </Link>
                    <p className="type-caption max-w-[140px] truncate text-ink-subtle" dir="ltr" title={loan.id}>
                      {loan.id}
                    </p>
                  </td>
                  <td className="type-body-sm px-3 py-3 text-ink">{loan.owner_name}</td>
                  <td className="type-body-sm px-3 py-3 text-ink">{loan.borrower_name}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge meta={status.loan(loan.status)} />
                      {loan.overdue_days > 0 ? (
                        <span className="type-caption rounded-pill bg-danger-soft px-2 py-0.5 text-danger">
                          {toPersianDigits(loan.overdue_days)} روز دیرکرد
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="type-caption px-3 py-3 text-ink-muted">
                    {loan.due_date ? <JalaliDate value={loan.due_date} style="short" /> : "—"}
                  </td>
                  <td className="type-caption px-3 py-3 text-ink-muted">
                    <JalaliDate value={loan.created_at} style="short" />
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
        basePath="/admin/loans"
        params={{ q: q || undefined, status: statusFilter !== "all" ? statusFilter : undefined }}
      />
    </div>
  );
}
