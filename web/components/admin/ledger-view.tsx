import Link from "next/link";
import { Download } from "lucide-react";
import { AdminLedgerAdjustment } from "@/components/admin/admin-ledger-adjustment";
import { Pagination } from "@/components/common/pagination";
import { Money } from "@/components/format/money";
import { JalaliDate } from "@/components/format/jalali-date";
import { StatusBadge } from "@/components/domain/status-badge";
import { Stat } from "@/components/common/stat";
import { requireAdmin } from "@/lib/server/auth";
import { can, listLedger } from "@/server/mock/admin";
import { status } from "@/lib/status";

const TYPES = [
  { value: "all", label: "همه" },
  { value: "contribution_in", label: "سهم صندوق از مشارکت" },
  { value: "commission_in", label: "سهم پلتفرم" },
  { value: "compensation_out", label: "جبران خسارت" },
  { value: "refund_reversal", label: "برگشت وجه" },
  { value: "adjustment", label: "اصلاح دستی" },
];

const TITLES = {
  fund: "دفتر صندوق",
  platform: "دفتر درآمد سکو",
} as const;

export async function AdminLedgerView({
  ledger,
  searchParams,
}: {
  ledger: "fund" | "platform";
  searchParams: { type?: string; page?: string };
}) {
  const admin = await requireAdmin(ledger === "fund" ? "fund_ledger" : "platform_ledger");
  const typeFilter = TYPES.some((t) => t.value === searchParams.type)
    ? searchParams.type!
    : "all";
  const page = Number(searchParams.page) > 0 ? Number(searchParams.page) : 1;
  const result = listLedger(admin, ledger, { type: typeFilter, page, limit: 30 });
  const latest = result.data[0]?.balance_after_irr ?? null;
  const canAdjust = can(admin, "settings");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex max-w-2xl flex-col gap-1.5">
          <p className="eyebrow">دفتر مالی</p>
          <h1 className="type-h2 text-ink">{TITLES[ledger]}</h1>
          <p className="type-body-sm text-ink-muted">
            دفتر فقط افزودنی است؛ ردیف‌ها حذف یا ویرایش نمی‌شوند و هر اصلاح یک ورودی جدید است.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/v1/admin/ledgers/${ledger}/export.csv`}
            className="type-body-sm inline-flex h-11 items-center gap-1.5 rounded-sm border border-border bg-surface px-3 text-ink hover:bg-surface-muted"
          >
            <Download aria-hidden className="size-4" />
            خروجی CSV
          </a>
          {canAdjust ? <AdminLedgerAdjustment ledger={ledger} /> : null}
        </div>
      </div>

      <div className="grid gap-x-8 gap-y-6 border-y border-border py-5 sm:grid-cols-2">
        <Stat
          label="موجودی جاری (بر اساس ردیف‌های این دفتر)"
          value={latest !== null ? <Money irr={latest} /> : "—"}
          hint="مجموع جبری ورودی و خروجی‌ها"
        />
        <Stat label="تعداد ردیف‌ها" value={result.meta.total.toLocaleString("fa-IR")} />
      </div>

      <form
        method="get"
        className="flex flex-wrap items-end gap-3"
        aria-label="فیلتر دفتر"
      >
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">نوع ردیف</span>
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
        <button
          type="submit"
          className="type-body-sm h-11 rounded-sm bg-primary px-4 text-on-primary hover:bg-primary-hover"
        >
          اعمال
        </button>
        {typeFilter !== "all" ? (
          <Link
            href={`/admin/ledgers/${ledger}`}
            className="type-body-sm pb-3.5 text-ink-muted hover:text-ink"
          >
            پاک‌کردن
          </Link>
        ) : null}
      </form>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse">
          <thead>
            <tr className="border-b border-border-strong">
              {["تاریخ", "نوع", "مبلغ", "موجودی پس از ردیف", "مرجع", "یادداشت", "ثبت‌کننده"].map((head) => (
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
                <tr key={entry.id} className="border-b border-border">
                  <td className="type-caption whitespace-nowrap px-3 py-3 text-ink-muted">
                    <JalaliDate value={entry.created_at} style="datetime" />
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge meta={status.ledger(entry.type)} />
                  </td>
                  <td
                    className={`type-body-sm whitespace-nowrap px-3 py-3 tabular-nums ${
                      entry.amount_irr >= 0 ? "text-success" : "text-danger"
                    }`}
                  >
                    {entry.amount_irr > 0 ? "+" : ""}
                    <Money irr={entry.amount_irr} />
                  </td>
                  <td className="type-body-sm whitespace-nowrap px-3 py-3 text-ink">
                    <Money irr={entry.balance_after_irr} />
                  </td>
                  <td className="type-caption px-3 py-3 text-ink-muted" dir="ltr">
                    {entry.reference ?? "—"}
                  </td>
                  <td className="type-caption max-w-[260px] px-3 py-3 text-ink-muted">
                    {entry.note ?? "—"}
                  </td>
                  <td className="type-caption px-3 py-3 text-ink-muted">{entry.actor}</td>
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
        basePath={`/admin/ledgers/${ledger}`}
        params={{ type: typeFilter !== "all" ? typeFilter : undefined }}
      />
    </div>
  );
}
