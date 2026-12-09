import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Stat } from "@/components/common/stat";
import { Money } from "@/components/format/money";
import { requireAdmin } from "@/lib/server/auth";
import { getDashboard } from "@/server/mock/admin";
import { formatNumber } from "@/lib/format";
import { status } from "@/lib/status";
import type { LoanStatus } from "@/lib/types";

export const metadata: Metadata = { title: "داشبورد" };

const OPEN_STATUSES: LoanStatus[] = ["awaiting_payment", "awaiting_handover", "active"];

export default async function AdminDashboardPage() {
  const admin = await requireAdmin();
  const data = getDashboard(admin);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2 border-b border-border pb-6">
        <p className="eyebrow">نمای کلی</p>
        <h1 className="type-h1 text-ink">داشبورد عملیات</h1>
        <p className="type-body-sm text-ink-muted">
          وضعیت کتابخانه بر اساس آمار ثبت‌شده در سامانه.
        </p>
      </div>

      <section aria-labelledby="kpi-users">
        <h2 id="kpi-users" className="type-label mb-3 text-ink-muted">
          کاربران و محتوا
        </h2>
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
          <Stat label="کاربران" value={formatNumber(data.users)} />
          <Stat label="کتاب‌های فعال" value={formatNumber(data.active_listings)} />
          <Stat label="درخواست‌های امروز" value={formatNumber(data.requests_today)} />
          <Stat label="پرداخت‌های موفق امروز" value={formatNumber(data.payments_today)} />
        </div>
      </section>

      <section aria-labelledby="kpi-loans">
        <h2 id="kpi-loans" className="type-label mb-3 text-ink-muted">
          امانت‌ها بر اساس وضعیت
        </h2>
        <div className="grid grid-cols-2 border-y border-border sm:grid-cols-3 sm:divide-x sm:divide-border lg:grid-cols-6">
          {(Object.keys(data.loans_by_status) as LoanStatus[]).map((key) => (
            <Link
              key={key}
              href={`/admin/loans?status=${key}`}
              className="group flex flex-col gap-1 px-4 py-4 transition-colors hover:bg-surface-muted"
            >
              <span className="type-caption text-ink-muted">{status.loan(key).label}</span>
              <span className="type-h3 tabular-nums text-ink">
                {formatNumber(data.loans_by_status[key])}
              </span>
            </Link>
          ))}
        </div>
        {OPEN_STATUSES.length > 0 ? (
          <p className="type-caption mt-2 text-ink-subtle">
            <Link href="/admin/loans?status=open" className="hover:text-ink">
              مشاهدهٔ امانت‌های در جریان
            </Link>
          </p>
        ) : null}
      </section>

      <section aria-labelledby="kpi-ops">
        <h2 id="kpi-ops" className="type-label mb-1 text-ink-muted">
          نیازمند پیگیری
        </h2>
        <div className="border-t border-border">
          <Link
            href="/admin/disputes?status=open"
            className="group flex items-center justify-between gap-3 border-b border-border py-4"
          >
            <div className="flex items-baseline gap-3">
              <span className="type-h3 tabular-nums text-ink">
                {formatNumber(data.disputes_open)}
              </span>
              <span className="type-body-sm text-ink-muted">اختلاف باز یا در بررسی</span>
            </div>
            <span className="type-body-sm inline-flex items-center gap-1 text-primary-hover">
              صف اختلاف‌ها
              <ArrowLeft
                aria-hidden
                className="size-4 transition-transform group-hover:-translate-x-0.5"
              />
            </span>
          </Link>
          <Link
            href="/admin/loans?status=open"
            className="group flex items-center justify-between gap-3 border-b border-border py-4"
          >
            <div className="flex items-baseline gap-3">
              <span className="type-h3 tabular-nums text-ink">
                {formatNumber(data.refunds_pending)}
              </span>
              <span className="type-body-sm text-ink-muted">بازگشت وجه در انتظار</span>
            </div>
            <span className="type-body-sm inline-flex items-center gap-1 text-primary-hover">
              امانت‌ها
              <ArrowLeft
                aria-hidden
                className="size-4 transition-transform group-hover:-translate-x-0.5"
              />
            </span>
          </Link>
        </div>
      </section>

      {admin.role === "admin" ? (
        <section aria-labelledby="kpi-finance">
          <h2 id="kpi-finance" className="type-label mb-3 text-ink-muted">
            موجودی دفاتر
          </h2>
          <div className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2">
            <Stat
              label="موجودی صندوق"
              value={<Money irr={data.fund_balance_irr ?? 0} />}
              hint="مجموع ورودی و خروجی‌های دفتر صندوق (فقط مدیر کل)"
            />
            <Stat
              label="موجودی سکو"
              value={<Money irr={data.platform_balance_irr ?? 0} />}
              hint="مجموع درآمد ثبت‌شدهٔ سکو (فقط مدیر کل)"
            />
          </div>
        </section>
      ) : (
        <p className="type-caption border-s-2 border-border-strong bg-surface-muted p-3 text-ink-muted">
          موجودی دفاتر مالی فقط برای مدیر کل نمایش داده می‌شود.
        </p>
      )}
    </div>
  );
}
