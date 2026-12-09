import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { AdminLoanForceCancel } from "@/components/admin/admin-loan-force-cancel";
import { BookCover } from "@/components/common/book-cover";
import { StatusBadge } from "@/components/domain/status-badge";
import { JalaliDate } from "@/components/format/jalali-date";
import { Money } from "@/components/format/money";
import { Alert } from "@/components/ui/alert";
import { AppError } from "@/lib/errors";
import { requireAdmin } from "@/lib/server/auth";
import { getAdminLoan } from "@/server/mock/admin";
import { status } from "@/lib/status";
import { toPersianDigits } from "@/lib/format";

export const metadata: Metadata = { title: "جزئیات امانت" };
export const dynamic = "force-dynamic";

function maskPhone(phone: string): string {
  if (phone.length < 8) return "—";
  return `${phone.slice(0, 4)}***${phone.slice(-4)}`;
}

export default async function AdminLoanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin("loans");
  const { id } = await params;
  let loan;
  try {
    loan = getAdminLoan(admin, id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  const handoverDone = Boolean(loan.handover_at);
  const paid = loan.payment.status === "paid";

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/loans" className="type-body-sm inline-flex items-center gap-1 text-ink-muted hover:text-ink">
        <ArrowRight aria-hidden className="size-4" />
        بازگشت به فهرست امانت‌ها
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="w-14 shrink-0">
            <BookCover title={loan.book.title} src={loan.book.cover_url} />
          </span>
          <div className="flex flex-col gap-1">
            <p className="eyebrow">امانت</p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="type-h1 text-ink">{loan.book.title}</h1>
              <StatusBadge meta={status.loan(loan.status)} />
              {loan.overdue_days > 0 ? (
                <span className="type-caption rounded-pill bg-danger-soft px-2 py-0.5 text-danger">
                  {toPersianDigits(loan.overdue_days)} روز دیرکرد
                </span>
              ) : null}
            </div>
            <p className="type-body-sm text-ink-muted">{loan.book.author}</p>
            <p className="type-caption text-ink-subtle" dir="ltr">
              {loan.id}
            </p>
          </div>
        </div>
        {loan.can_force_cancel ? (
          <AdminLoanForceCancel
            loanId={loan.id}
            bookTitle={loan.book.title}
            paymentPaid={paid}
            handoverDone={handoverDone}
            refundAmountIrr={loan.payment.amount_irr}
          />
        ) : null}
      </div>

      {loan.cancel_reason ? (
        <Alert tone="warning" title="این امانت لغو شده است">
          دلیل: {loan.cancel_reason}
          {loan.refund_status === "refunded" && loan.refunded_at ? (
            <span className="mt-1 block type-caption">
              بازگشت وجه در <JalaliDate value={loan.refunded_at} style="datetime" /> ثبت شده است.
            </span>
          ) : null}
        </Alert>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <section className="flex flex-col gap-2 border-t border-border pt-4">
          <h2 className="type-label text-ink">طرفین</h2>
          {[
            { label: "صاحب کتاب", party: loan.owner },
            { label: "کتاب‌گیرنده", party: loan.borrower },
          ].map(({ label, party }) => (
            <div key={party.id} className="flex items-center justify-between gap-2 border-t border-border pt-2 first:border-0 first:pt-0">
              <div>
                <p className="type-caption text-ink-muted">{label}</p>
                <Link href={`/admin/users/${party.id}`} className="type-body-sm text-ink hover:underline">
                  {party.display_name}
                </Link>
                <p className="type-caption text-ink" dir="ltr">
                  {maskPhone(party.phone)}
                </p>
              </div>
            </div>
          ))}
          <p className="type-caption text-ink-subtle">
            شماره‌ها پوشیده نمایش داده می‌شوند؛ افشای کامل به مجوز و ثبت ممیزی نیاز دارد.
          </p>
        </section>

        <section className="flex flex-col gap-2 border-t border-border pt-4">
          <h2 className="type-label text-ink">پرداخت و بازگشت وجه</h2>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 type-body-sm">
            <dt className="text-ink-muted">وضعیت پرداخت</dt>
            <dd>
              <StatusBadge meta={status.payment(loan.payment.status)} />
            </dd>
            <dt className="text-ink-muted">مبلغ مشارکت</dt>
            <dd className="text-ink">
              <Money irr={loan.payment.amount_irr} />
            </dd>
            <dt className="text-ink-muted">سهم صندوق</dt>
            <dd className="text-ink">
              <Money irr={loan.payment.fund_share_irr} />
            </dd>
            <dt className="text-ink-muted">سهم سکو</dt>
            <dd className="text-ink">
              <Money irr={loan.payment.platform_share_irr} />
            </dd>
            <dt className="text-ink-muted">وضعیت بازگشت</dt>
            <dd>
              <StatusBadge meta={status.refund(loan.refund_status)} />
            </dd>
            <dt className="text-ink-muted">مهلت پرداخت</dt>
            <dd className="text-ink">
              {loan.payment.deadline_at ? (
                <JalaliDate value={loan.payment.deadline_at} style="datetime" />
              ) : (
                "—"
              )}
            </dd>
          </dl>
        </section>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="flex flex-col gap-2 border-t border-border pt-4">
          <h2 className="type-label text-ink">زمان‌های کلیدی و کدها</h2>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 type-body-sm">
            <dt className="text-ink-muted">مهلت بازگشت</dt>
            <dd className="text-ink">
              {loan.due_date ? <JalaliDate value={loan.due_date} style="datetime" /> : "—"}
            </dd>
            <dt className="text-ink-muted">تحویل</dt>
            <dd className="text-ink">
              {loan.handover_at ? <JalaliDate value={loan.handover_at} style="datetime" /> : "انجام نشده"}
            </dd>
            <dt className="text-ink-muted">بازگشت</dt>
            <dd className="text-ink">
              {loan.returned_at ? <JalaliDate value={loan.returned_at} style="datetime" /> : "انجام نشده"}
            </dd>
            <dt className="text-ink-muted">تمدید</dt>
            <dd className="text-ink">{status.renewal(loan.renewal_status).label}</dd>
            <dt className="text-ink-muted">کد تحویل</dt>
            <dd className="text-ink">
              {loan.code_state.handover_sent
                ? loan.code_state.handover_locked
                  ? "ارسال‌شده (قفل پس از تلاش‌های ناموفق)"
                  : "ارسال‌شده"
                : "ارسال نشده"}
            </dd>
            <dt className="text-ink-muted">کد بازگشت</dt>
            <dd className="text-ink">
              {loan.code_state.return_sent
                ? loan.code_state.return_locked
                  ? "ارسال‌شده (قفل پس از تلاش‌های ناموفق)"
                  : "ارسال‌شده"
                : "ارسال نشده"}
            </dd>
          </dl>
          <p className="type-caption text-ink-subtle">
            کدهای تحویل و بازگشت هرگز در پنل نمایش داده نمی‌شوند.
          </p>
        </section>

        <section className="flex flex-col gap-2 border-t border-border pt-4">
          <h2 className="type-label text-ink">اختلاف‌ها</h2>
          {loan.disputes.length === 0 ? (
            <p className="type-body-sm text-ink-muted">اختلافی برای این امانت ثبت نشده است.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {loan.disputes.map((dispute) => (
                <li key={dispute.id} className="flex items-center justify-between gap-2">
                  <Link
                    href={`/admin/disputes/${dispute.id}`}
                    className="type-body-sm text-ink hover:underline"
                  >
                    اختلاف {dispute.id}
                  </Link>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge meta={status.disputeType(dispute.type)} />
                    <StatusBadge meta={status.dispute(dispute.status)} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {loan.next_action ? (
            <p className="type-caption mt-1 text-ink-muted">گام بعدی سیستم: {loan.next_action}</p>
          ) : null}
        </section>
      </div>

      <section className="flex flex-col gap-3 border-t border-border pt-4">
        <h2 className="type-label text-ink">رویدادها</h2>
        <ol className="relative flex flex-col gap-3 border-s border-border ps-4">
          {loan.events.map((event) => (
            <li key={event.id} className="flex flex-col gap-0.5">
              <span className="type-body-sm text-ink">{event.title}</span>
              <span className="type-caption text-ink-muted">
                <JalaliDate value={event.created_at} style="datetime" />
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
