import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/common/pagination";
import { StatusBadge } from "@/components/domain/status-badge";
import { JalaliDate } from "@/components/format/jalali-date";
import { requireAdmin } from "@/lib/server/auth";
import { listAdminLoans } from "@/server/mock/admin";
import { status } from "@/lib/status";
import { toPersianDigits } from "@/lib/format";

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
    <div className="flex flex-col gap-4">
      <h1 className="type-h2 text-ink">امانت‌ها</h1>

      <form method="get" className="flex flex-wrap items-end gap-2" aria-label="جست‌وجوی امانت‌ها">
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">جست‌وجو (کتاب، صاحب، کتاب‌گیرنده)</span>
          <input
            name="q"
            defaultValue={q}
            className="type-body-sm h-10 w-64 rounded-sm border border-border bg-surface px-3 text-ink"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">وضعیت</span>
          <select
            name="status"
            defaultValue={statusFilter}
            className="type-body-sm h-10 rounded-sm border border-border bg-surface px-2 text-ink"
          >
            {STATUSES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="type-body-sm h-10 rounded-sm bg-primary px-4 text-on-primary">
          اعمال
        </button>
        {q || statusFilter !== "all" ? (
          <Link href="/admin/loans" className="type-body-sm pb-2.5 text-ink-muted hover:text-ink">
            پاک‌کردن
          </Link>
        ) : null}
      </form>

      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full min-w-[860px] border-collapse bg-surface">
          <thead>
            <tr className="border-b border-border bg-surface-muted">
              {["کتاب", "صاحب", "کتاب‌گیرنده", "وضعیت", "مهلت بازگشت", "ثبت"].map((head) => (
                <th key={head} scope="col" className="type-caption px-3 py-2 text-start font-medium text-ink-muted">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.data.length === 0 ? (
              <tr>
                <td colSpan={6} className="type-body-sm px-3 py-8 text-center text-ink-muted">
                  امانتی با این فیلتر یافت نشد.
                </td>
              </tr>
            ) : (
              result.data.map((loan) => (
                <tr key={loan.id} className="border-b border-border last:border-0 hover:bg-surface-muted/60">
                  <td className="px-3 py-3">
                    <Link href={`/admin/loans/${loan.id}`} className="type-body-sm font-medium text-ink hover:underline">
                      {loan.book_title}
                    </Link>
                    <p className="type-caption text-ink-subtle" dir="ltr">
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
