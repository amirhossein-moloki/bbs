import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CircleCheck, CircleX, Clock3, ShieldCheck } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Logo } from "@/components/layout/logo";
import { PaymentRetryButton } from "@/components/domain/payment-retry-button";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/common/link-button";
import { Money } from "@/components/format/money";
import { requireViewer } from "@/lib/server/auth";
import { getLoanDetail } from "@/lib/server/data";
import { ServerApiError } from "@/lib/server/api";
import { formatJalaliDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "نتیجهٔ پرداخت", robots: { index: false } };
export const dynamic = "force-dynamic";

function isPast(value: string | null): boolean {
  return value !== null && new Date(value).getTime() < Date.now();
}

export default async function PaymentResultPage({
  searchParams,
}: {
  searchParams: Promise<{ loan?: string }>;
}) {
  const { loan: loanId } = await searchParams;
  await requireViewer();

  let loan = null;
  if (loanId) {
    try {
      loan = await getLoanDetail(loanId);
    } catch (error) {
      if (!(error instanceof ServerApiError)) throw error;
    }
  }

  if (!loan) {
    return (
      <Shell>
        <Alert tone="danger" title="نتیجه‌ای برای نمایش نیست">
          امانت مورد نظر یافت نشد. وضعیت پرداخت‌ها را از صفحهٔ امانت‌ها بررسی
          کنید.
        </Alert>
        <div className="mt-4">
          <LinkButton href="/loans" size="sm">
            امانت‌های من
          </LinkButton>
        </div>
      </Shell>
    );
  }

  const paid = loan.payment.status === "paid";
  const expired =
    loan.status === "expired" ||
    (loan.status === "awaiting_payment" && isPast(loan.payment.deadline_at));

  const title = paid
    ? "پرداخت تأیید شد"
    : expired
      ? "مهلت پرداخت تمام شده است"
      : "پرداخت انجام نشد";

  return (
    <Shell>
      <div className="flex flex-col">
        <p className="eyebrow">رسید پرداخت</p>
        <div className="mt-4 flex items-start gap-4">
          {paid ? (
            <CircleCheck aria-hidden className="mt-0.5 size-9 shrink-0 text-success" />
          ) : (
            <CircleX aria-hidden className="mt-0.5 size-9 shrink-0 text-danger" />
          )}
          <div className="flex flex-col gap-2">
            <h1 className="type-h2 text-ink">{title}</h1>
            <p className="type-body leading-7 text-ink-muted">
              {paid
                ? "هزینهٔ مشارکت با موفقیت ثبت شد. اکنون می‌توانید با صاحب کتاب برای تحویل هماهنگ کنید."
                : expired
                  ? "این امانت به دلیل پایان مهلت پرداخت منقضی شده است. برای امانت این کتاب باید درخواست جدیدی ثبت کنید."
                  : "پرداخت کامل نشد یا لغو شد. تا پایان مهلت می‌توانید دوباره تلاش کنید."}
            </p>
          </div>
        </div>

        <dl className="mt-8 flex flex-col border-t border-border">
          <ReceiptRow label="مبلغ مشارکت">
            <Money irr={loan.payment.amount_irr} />
          </ReceiptRow>
          <ReceiptRow label="وضعیت پرداخت">
            <span className={paid ? "text-success" : "text-danger"}>
              {paid ? "پرداخت‌شده" : "پرداخت‌نشده"}
            </span>
          </ReceiptRow>
          {loan.payment.deadline_at && !paid ? (
            <ReceiptRow label="مهلت پرداخت">
              <span className="inline-flex items-center gap-1">
                <Clock3 aria-hidden className="size-4 text-ink-subtle" />
                {formatJalaliDateTime(loan.payment.deadline_at)}
              </span>
            </ReceiptRow>
          ) : null}
          {loan.payment.paid_at ? (
            <ReceiptRow label="زمان تأیید">
              {formatJalaliDateTime(loan.payment.paid_at)}
            </ReceiptRow>
          ) : null}
          <ReceiptRow label="کتاب">{loan.book.title}</ReceiptRow>
        </dl>

        <div className="mt-6 flex items-start gap-2 border-s-2 border-border-strong bg-surface-muted px-4 py-3">
          <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-muted" />
          <div>
            <p className="type-body-sm text-ink">
              این نتیجه از وضعیت ثبت‌شده در سرور خوانده شده است
            </p>
            <p className="type-caption mt-1 text-ink-muted">
              پارامترهای آدرس صفحه ملاک موفقیت پرداخت نیستند. اگر مبلغی از حساب
              شما کسر شده اما نتیجه ناموفق است، پیش از تلاش دوباره با پشتیبانی
              تماس بگیرید.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
          <LinkButton href="/loans" variant="secondary">
            امانت‌های من
          </LinkButton>
          {paid ? (
            <LinkButton href={`/loans/${loan.id}`}>مشاهدهٔ امانت</LinkButton>
          ) : expired ? (
            <LinkButton href={`/books/${loan.book.id}`}>ثبت درخواست جدید</LinkButton>
          ) : loan.status === "awaiting_payment" ? (
            <PaymentRetryButton loanId={loan.id} />
          ) : (
            <LinkButton href={`/loans/${loan.id}`}>مشاهدهٔ امانت</LinkButton>
          )}
        </div>

        <p className="type-caption mt-8 text-center">
          <Link href={`/loans/${loan.id}`} className="text-ink-muted hover:text-ink">
            بازگشت به جزئیات امانت
          </Link>
        </p>
      </div>
    </Shell>
  );
}

function ReceiptRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-3.5">
      <dt className="type-body-sm text-ink-muted">{label}</dt>
      <dd className="type-body-sm text-ink">{children}</dd>
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border">
        <Container className="flex h-16 items-center">
          <Logo />
        </Container>
      </header>
      <Container size="reading" className="py-10 md:py-14">
        <div className="mx-auto max-w-xl">{children}</div>
      </Container>
    </div>
  );
}
