import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/common/pagination";
import { JalaliDate } from "@/components/format/jalali-date";
import { requireAdmin } from "@/lib/server/auth";
import { listAudit } from "@/server/mock/admin";

export const metadata: Metadata = { title: "گزارش ممیزی" };
export const dynamic = "force-dynamic";

const ACTIONS: { value: string; label: string }[] = [
  { value: "all", label: "همه" },
  { value: "user_suspend", label: "مسدودسازی کاربر" },
  { value: "user_unsuspend", label: "رفع مسدودی کاربر" },
  { value: "book_hide", label: "پنهان‌سازی کتاب" },
  { value: "book_unhide", label: "انتشار دوبارهٔ کتاب" },
  { value: "loan_force_cancel", label: "لغو اجباری امانت" },
  { value: "dispute_claim", label: "ارجاع پروندهٔ اختلاف" },
  { value: "dispute_decide", label: "ثبت رأی اختلاف" },
  { value: "dispute_payout", label: "ثبت پرداخت جبران" },
  { value: "settings_update", label: "به‌روزرسانی تنظیمات" },
  { value: "ledger_adjustment", label: "اصلاح دستی دفتر" },
];

const LABELS = new Map(ACTIONS.map((action) => [action.value, action.label]));

const AUDIT_VALUE_LABELS: Record<string, string> = {
  open: "باز",
  under_review: "در حال بررسی",
  active: "فعال",
  suspended: "مسدود",
  hidden: "پنهان",
  cancelled: "لغوشده",
  resolved_no_action: "رسیدگی‌شده — بدون جبران",
  resolved_compensated: "رسیدگی‌شده — با جبران",
  closed: "بسته",
  pending_profile: "پروفایل ناقص",
  deactivated: "غیرفعال",
  paused: "متوقف",
  removed: "حذف‌شده",
};

function formatAuditValue(value: string | null): string {
  if (!value) return "—";
  return AUDIT_VALUE_LABELS[value] ?? value;
}

export default async function AdminAuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; action?: string; page?: string }>;
}) {
  const admin = await requireAdmin("audit");
  const params = await searchParams;
  const q = params.q ?? "";
  const actionFilter = ACTIONS.some((a) => a.value === params.action)
    ? params.action!
    : "all";
  const page = Number(params.page) > 0 ? Number(params.page) : 1;
  const result = listAudit(admin, { q, action: actionFilter, page, limit: 30 });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <p className="eyebrow">ردپای اقدامات</p>
        <h1 className="type-h2 text-ink">گزارش ممیزی</h1>
        <p className="type-body-sm text-ink-muted">
          هر اقدام مدیریتی با عامل، هدف، مقدار قبلی و جدید و شناسهٔ درخواست ثبت می‌شود.
        </p>
      </div>

      <form
        method="get"
        className="flex flex-wrap items-end gap-3 border-y border-border py-4"
        aria-label="فیلتر گزارش ممیزی"
      >
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">جست‌وجو (عامل، هدف، اقدام)</span>
          <input
            name="q"
            defaultValue={q}
            className="type-body-sm h-11 w-full rounded-sm border border-border bg-surface px-3 text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus sm:w-64"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">اقدام</span>
          <select
            name="action"
            defaultValue={actionFilter}
            className="type-body-sm h-11 rounded-sm border border-border bg-surface ps-3 pe-7 text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
          >
            {ACTIONS.map((option) => (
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
        {q || actionFilter !== "all" ? (
          <Link href="/admin/audit-log" className="type-body-sm pb-3.5 text-ink-muted hover:text-ink">
            پاک‌کردن
          </Link>
        ) : null}
      </form>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[740px] border-collapse">
          <thead>
            <tr className="border-b border-border-strong">
              {["تاریخ", "عامل", "اقدام", "هدف", "قبل", "بعد", "شناسهٔ درخواست"].map((head) => (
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
                  ردیفی با این فیلتر وجود ندارد.
                </td>
              </tr>
            ) : (
              result.data.map((entry) => (
                <tr key={entry.id} className="border-b border-border align-top">
                  <td className="type-caption whitespace-nowrap px-3 py-3 text-ink-muted">
                    <JalaliDate value={entry.created_at} style="datetime" />
                  </td>
                  <td className="type-body-sm px-3 py-3 text-ink">{entry.actor}</td>
                  <td className="type-body-sm px-3 py-3 text-ink">
                    {LABELS.get(entry.action) ?? entry.action}
                  </td>
                  <td className="type-caption px-3 py-3 text-ink-muted" dir="ltr">
                    {entry.target}
                  </td>
                  <td className="type-caption max-w-[160px] truncate px-3 py-3 text-ink-muted" title={entry.before ?? ""}>
                    {formatAuditValue(entry.before)}
                  </td>
                  <td className="type-caption max-w-[160px] truncate px-3 py-3 text-ink-muted" title={entry.after ?? ""}>
                    {formatAuditValue(entry.after)}
                  </td>
                  <td className="type-caption px-3 py-3 text-ink-subtle" dir="ltr">
                    {entry.request_id}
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
        basePath="/admin/audit-log"
        params={{ q: q || undefined, action: actionFilter !== "all" ? actionFilter : undefined }}
      />
    </div>
  );
}
