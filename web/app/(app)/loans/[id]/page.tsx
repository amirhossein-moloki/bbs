import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, KeyRound, ShieldCheck, Wallet } from "lucide-react";
import { Container } from "@/components/layout/container";
import { BookCover } from "@/components/common/book-cover";
import { Stars } from "@/components/common/stars";
import { CopyButton } from "@/components/common/copy-button";
import { StatusBadge } from "@/components/domain/status-badge";
import { LoanStepper } from "@/components/domain/loan-stepper";
import { LoanTimeline } from "@/components/domain/loan-timeline";
import { LoanActionsPanel } from "@/components/domain/loan-actions-panel";
import { Avatar } from "@/components/ui/avatar";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/common/link-button";
import { Money } from "@/components/format/money";
import { JalaliDate } from "@/components/format/jalali-date";
import { ServerApiError } from "@/lib/server/api";
import { requireViewer } from "@/lib/server/auth";
import { formatJalaliDateTime, toPersianDigits } from "@/lib/format";
import { loanStatusMeta, status } from "@/lib/status";
import { getLoanDetail } from "@/lib/server/data";

export const metadata: Metadata = { title: "جزئیات امانت" };
export const dynamic = "force-dynamic";

export default async function LoanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireViewer();
  let loan;
  try {
    loan = await getLoanDetail(id);
  } catch (error) {
    if (error instanceof ServerApiError && (error.status === 404 || error.status === 403)) {
      notFound();
    }
    throw error;
  }

  const isTerminal = loan.status === "cancelled" || loan.status === "expired";

  return (
    <Container size="reading">
      <nav aria-label="مسیر صفحه" className="type-caption mb-4 text-ink-muted">
        <Link href="/loans" className="hover:text-ink">
          امانت‌ها
        </Link>
        <span aria-hidden> / </span>
        <span className="text-ink">{loan.book.title}</span>
      </nav>

      <div className="flex flex-col gap-6">
        <section className="rounded-md border border-border bg-surface p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <Link href={`/books/${loan.book.id}`} className="w-16 shrink-0" aria-label="صفحهٔ کتاب">
                <BookCover title={loan.book.title} src={loan.book.cover_url} />
              </Link>
              <div>
                <h1 className="type-h2 text-ink">{loan.book.title}</h1>
                <p className="type-body-sm text-ink-muted">{loan.book.author}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <StatusBadge meta={loanStatusMeta(loan)} />
                  <span className="type-caption rounded-pill bg-surface-muted px-2 py-0.5 text-ink-muted">
                    {loan.role === "owner" ? "شما صاحب کتاب هستید" : "شما امانت‌گیرنده هستید"}
                  </span>
                  {loan.overdue_days > 0 ? (
                    <StatusBadge
                      meta={{ label: `${toPersianDigits(loan.overdue_days)} روز تأخیر`, tone: "danger" }}
                    />
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {!isTerminal ? (
            <div className="mt-5 overflow-x-auto pb-1">
              <LoanStepper status={loan.status} />
            </div>
          ) : (
            <Alert
              tone={loan.status === "expired" ? "warning" : "info"}
              title={loan.status === "expired" ? "این امانت منقضی شده است" : "این امانت لغو شده است"}
              className="mt-4"
            >
              {loan.payment.status === "paid"
                ? "اگر مبلغ پرداخت‌شده واجد شرایط بازگشت باشد، وضعیت بازگشت هزینه در بخش پرداخت نمایش داده می‌شود."
                : "مبلغی برای این امانت پرداخت نشده است."}
            </Alert>
          )}

          {loan.next_action ? (
            <div className="mt-4 rounded-sm bg-primary-soft p-3">
              <p className="type-label text-primary-hover">اقدام بعدی</p>
              <p className="type-body-sm mt-0.5 text-ink">{loan.next_action}</p>
            </div>
          ) : null}

          {loan.actions.length > 0 ? (
            <div className="mt-5 border-t border-border pt-4">
              <h2 className="type-h3 mb-3 text-ink">اقدام‌ها</h2>
              <LoanActionsPanel loan={loan} />
            </div>
          ) : null}
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <section
            aria-labelledby="payment-info"
            className="rounded-md border border-border bg-surface p-4"
          >
            <h2 id="payment-info" className="type-h3 mb-3 flex items-center gap-2 text-ink">
              <Wallet aria-hidden className="size-5 text-ink-muted" />
              هزینهٔ مشارکت
            </h2>
            <dl className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <dt className="type-body-sm text-ink-muted">مبلغ</dt>
                <dd className="type-body-sm font-medium text-ink">
                  <Money irr={loan.payment.amount_irr} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="type-body-sm text-ink-muted">وضعیت پرداخت</dt>
                <dd>
                  <StatusBadge meta={status.payment(loan.payment.status)} />
                </dd>
              </div>
              {loan.payment.deadline_at ? (
                <div className="flex items-center justify-between gap-2">
                  <dt className="type-body-sm text-ink-muted">مهلت پرداخت</dt>
                  <dd className="type-body-sm text-ink">
                    {formatJalaliDateTime(loan.payment.deadline_at)}
                  </dd>
                </div>
              ) : null}
              {loan.payment.paid_at ? (
                <div className="flex items-center justify-between gap-2">
                  <dt className="type-body-sm text-ink-muted">زمان پرداخت</dt>
                  <dd className="type-body-sm text-ink">
                    {formatJalaliDateTime(loan.payment.paid_at)}
                  </dd>
                </div>
              ) : null}
              {loan.payment.reference ? (
                <div className="flex items-center justify-between gap-2">
                  <dt className="type-body-sm text-ink-muted">شمارهٔ پیگیری</dt>
                  <dd className="type-body-sm inline-flex items-center gap-1 text-ink" dir="ltr">
                    <span>{toPersianDigits(loan.payment.reference)}</span>
                    <CopyButton value={loan.payment.reference} label="شمارهٔ پیگیری" />
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-2">
                <dt className="type-body-sm text-ink-muted">وضعیت بازگشت هزینه</dt>
                <dd>
                  <StatusBadge meta={status.refund(loan.refund_status)} />
                </dd>
              </div>
            </dl>
            {loan.payment.status === "paid" && loan.handover_at === null ? (
              <p className="type-caption mt-3 text-ink-muted">
                پیش از ثبت تحویل، در صورت لغو امانت مبلغ پرداختی بازگردانده
                می‌شود. پس از تحویل، هزینهٔ مشارکت بازگشت‌پذیر نیست.
              </p>
            ) : null}
          </section>

          <section
            aria-labelledby="counterparty-info"
            className="rounded-md border border-border bg-surface p-4"
          >
            <h2 id="counterparty-info" className="type-h3 mb-3 flex items-center gap-2 text-ink">
              <ShieldCheck aria-hidden className="size-5 text-ink-muted" />
              طرف مقابل
            </h2>
            <div className="flex items-center gap-3">
              <Avatar
                name={loan.counterparty.display_name}
                src={loan.counterparty.avatar_url}
                size="md"
              />
              <div className="min-w-0">
                <Link
                  href={`/users/${loan.counterparty.id}`}
                  className="type-body font-medium text-ink hover:underline"
                >
                  {loan.counterparty.display_name}
                </Link>
                <div className="flex flex-wrap items-center gap-x-3 type-caption text-ink-muted">
                  <Stars
                    value={loan.counterparty.avg_rating}
                    count={undefined}
                  />
                  <span>{loan.counterparty.city.name_fa}</span>
                </div>
              </div>
            </div>
            <div className="mt-3 rounded-sm bg-surface-muted p-3">
              <p className="type-body-sm font-medium text-ink">
                {loan.role === "owner" ? "امانت‌گیرنده" : "صاحب کتاب"}
              </p>
              {loan.counterparty_phone ? (
                <p className="mt-1 inline-flex items-center gap-1 type-body-sm text-ink" dir="ltr">
                  <span>{toPersianDigits(loan.counterparty_phone)}</span>
                  <CopyButton value={loan.counterparty_phone} label="شمارهٔ تماس" />
                </p>
              ) : (
                <p className="type-caption mt-1 text-ink-muted">
                  شمارهٔ تماس نمایش داده نشده است. با توافق، می‌توانید شماره خود را
                  با طرف مقابل به اشتراک بگذارید؛ شماره‌ها به‌صورت عمومی منتشر
                  نمی‌شوند.
                </p>
              )}
              {loan.my_phone_shared ? (
                <p className="type-caption mt-1 text-success">
                  شمارهٔ شما برای طرف مقابل قابل مشاهده است.
                </p>
              ) : null}
            </div>
          </section>

          {loan.code ? (
            <section
              aria-labelledby="code-state"
              className="rounded-md border border-border bg-surface p-4 md:col-span-2"
            >
              <h2 id="code-state" className="type-h3 mb-2 flex items-center gap-2 text-ink">
                <KeyRound aria-hidden className="size-5 text-ink-muted" />
                {loan.code.kind === "handover" ? "کد تحویل" : "کد بازگشت"}
              </h2>
              <p className="type-body-sm text-ink-muted">
                {loan.code.kind === "handover"
                  ? "کد شش‌رقمی به موبایل امانت‌گیرنده پیامک می‌شود و صاحب کتاب آن را برای ثبت تحویل وارد می‌کند."
                  : "کد شش‌رقمی به موبایل صاحب کتاب پیامک می‌شود و امانت‌گیرنده آن را برای ثبت بازگشت وارد می‌کند."}
              </p>
              <dl className="mt-3 grid gap-3 sm:grid-cols-3">
                <div>
                  <dt className="type-caption text-ink-muted">وضعیت کد</dt>
                  <dd className="type-body-sm text-ink">
                    {loan.code.locked
                      ? "قفل‌شده (تعداد تلاش بیش از حد)"
                      : loan.code.sent
                        ? "ارسال‌شده"
                        : "هنوز ارسال نشده"}
                  </dd>
                </div>
                <div>
                  <dt className="type-caption text-ink-muted">تلاش‌های باقی‌مانده</dt>
                  <dd className="type-body-sm text-ink">
                    {toPersianDigits(loan.code.attempts_left)} از ۵
                  </dd>
                </div>
                <div>
                  <dt className="type-caption text-ink-muted">اعتبار کد</dt>
                  <dd className="type-body-sm text-ink">
                    {loan.code.expires_at ? (
                      <JalaliDate value={loan.code.expires_at} style="time" />
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
              </dl>
              <p className="type-caption mt-3 text-ink-subtle">
                کد فقط برای شمارهٔ گیرندهٔ تعیین‌شده ارسال می‌شود و در این صفحه
                نمایش داده نمی‌شود. برای دریافت کد جدید از دکمهٔ اقدام استفاده
                کنید.
              </p>
            </section>
          ) : null}

          <section
            aria-labelledby="renewal-info"
            className="rounded-md border border-border bg-surface p-4"
          >
            <h2 id="renewal-info" className="type-h3 mb-2 flex items-center gap-2 text-ink">
              <BookOpen aria-hidden className="size-5 text-ink-muted" />
              تمدید
            </h2>
            {loan.renewal_status === "none" ? (
              <p className="type-body-sm text-ink-muted">
                تمدید ۱۵ روزهٔ امانت، یک‌بار و با تأیید صاحب کتاب ممکن است.
                {loan.can_request_renewal ? " اکنون می‌توانید درخواست تمدید ثبت کنید." : ""}
              </p>
            ) : loan.renewal_status === "requested" ? (
              <p className="type-body-sm text-ink">
                درخواست تمدید ثبت شده و در انتظار تصمیم{" "}
                {loan.role === "owner" ? "شما" : "صاحب کتاب"} است.
              </p>
            ) : loan.renewal_status === "approved" ? (
              <p className="type-body-sm text-success">تمدید تأیید شد؛ موعد بازگشت به‌روزرسانی شده است.</p>
            ) : (
              <p className="type-body-sm text-ink-muted">درخواست تمدید رد شده است.</p>
            )}
          </section>

          <section
            aria-labelledby="rating-info"
            className="rounded-md border border-border bg-surface p-4"
          >
            <h2 id="rating-info" className="type-h3 mb-2 text-ink">
              امتیاز و اختلاف
            </h2>
            <p className="type-body-sm text-ink-muted">
              {loan.my_rating_submitted
                ? "شما امتیاز خود را برای این امانت ثبت کرده‌اید."
                : loan.can_rate
                  ? "پس از پایان امانت می‌توانید به طرف مقابل امتیاز دهید."
                  : "ثبت امتیاز پس از تکمیل امانت و در بازهٔ مشخص‌شده ممکن می‌شود."}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {loan.dispute ? (
                <Link
                  href={`/disputes/${loan.dispute.id}`}
                  className="type-body-sm text-primary-hover hover:underline"
                >
                  مشاهدهٔ اختلاف
                </Link>
              ) : loan.can_create_dispute ? (
                <span className="type-caption text-ink-muted">
                  در صورت بروز مشکل می‌توانید از دکمهٔ «ثبت اختلاف» استفاده کنید.
                </span>
              ) : (
                <span className="type-caption text-ink-subtle">
                  در حال حاضر امکان ثبت اختلاف برای این امانت فعال نیست.
                </span>
              )}
              {loan.dispute ? <StatusBadge meta={status.dispute(loan.dispute.status)} /> : null}
            </div>
          </section>
        </div>

        <section aria-labelledby="loan-events" className="rounded-md border border-border bg-surface p-4">
          <h2 id="loan-events" className="type-h3 mb-4 text-ink">
            رویدادها
          </h2>
          <LoanTimeline events={loan.events} />
          <p className="type-caption mt-4 text-ink-subtle">
            ایجاد امانت: {formatJalaliDateTime(loan.created_at)}
            {loan.handover_at ? ` · تحویل: ${formatJalaliDateTime(loan.handover_at)}` : ""}
            {loan.returned_at ? ` · بازگشت: ${formatJalaliDateTime(loan.returned_at)}` : ""}
          </p>
        </section>

        <div className="flex flex-wrap gap-2">
          <LinkButton href="/loans" variant="secondary" size="sm">
            بازگشت به امانت‌ها
          </LinkButton>
          <LinkButton href="/chats" variant="ghost" size="sm">
            گفت‌وگو دربارهٔ این امانت
          </LinkButton>
        </div>
      </div>
    </Container>
  );
}
