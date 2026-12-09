import type { Metadata } from "next";
import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Logo } from "@/components/layout/logo";
import { MockGateway } from "@/components/domain/mock-gateway";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/common/link-button";
import { requireViewer } from "@/lib/server/auth";
import { getLoanDetail } from "@/lib/server/data";
import { ServerApiError } from "@/lib/server/api";

export const metadata: Metadata = { title: "درگاه پرداخت آزمایشی", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MockPaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ loan?: string; payment?: string }>;
}) {
  const { loan: loanId, payment: paymentId } = await searchParams;
  await requireViewer();
  const disabled = process.env.BSS_DISABLE_MOCK_PAYMENTS === "1";

  let loan = null;
  if (loanId) {
    try {
      loan = await getLoanDetail(loanId);
    } catch (error) {
      if (!(error instanceof ServerApiError)) throw error;
    }
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border">
        <Container className="flex h-16 items-center">
          <Logo />
        </Container>
      </header>
      <Container size="reading" className="py-10 md:py-14">
        <div className="mx-auto max-w-xl">
          <p className="eyebrow">محیط آزمایشی</p>
          <h1 className="type-h2 mt-2 flex items-center gap-2 text-ink">
            <FlaskConical aria-hidden className="size-6 text-warning" />
            درگاه پرداخت آزمایشی
          </h1>
          <p className="type-body-sm mt-2 text-ink-muted">
            این صفحه جایگزین درگاه واقعی است و فقط برای آزمون جریان پرداخت در
            محیط توسعه استفاده می‌شود. هیچ تراکنش واقعی انجام نمی‌شود.
          </p>

          <div className="mt-6">
            {disabled ? (
              <Alert tone="danger" title="درگاه آزمایشی غیرفعال است">
                پرداخت آزمایشی در این محیط غیرفعال شده است. از صفحهٔ امانت اقدام
                کنید یا با پشتیبانی تماس بگیرید.
              </Alert>
            ) : !loan || !paymentId ? (
              <div className="flex flex-col gap-4">
                <Alert tone="danger" title="لینک پرداخت معتبر نیست">
                  اطلاعات امانت یا پرداخت یافت نشد. از صفحهٔ امانت دوباره تلاش
                  کنید.
                </Alert>
                <LinkButton href="/loans" size="sm" variant="secondary">
                  بازگشت به امانت‌ها
                </LinkButton>
              </div>
            ) : loan.status !== "awaiting_payment" ? (
              <div className="flex flex-col gap-4">
                <Alert tone="info" title="این امانت در انتظار پرداخت نیست">
                  ممکن است پرداخت قبلاً انجام شده یا مهلت آن گذشته باشد. وضعیت
                  فعلی را در صفحهٔ امانت ببینید.
                </Alert>
                <LinkButton href={`/loans/${loan.id}`} size="sm">
                  مشاهدهٔ امانت
                </LinkButton>
              </div>
            ) : (
              <>
                <MockGateway
                  loanId={loan.id}
                  paymentId={paymentId}
                  amountIrr={loan.payment.amount_irr}
                />
                <p className="type-caption mt-6">
                  <Link href={`/loans/${loan.id}`} className="text-ink-muted hover:text-ink">
                    بازگشت به صفحهٔ امانت
                  </Link>
                </p>
              </>
            )}
          </div>
        </div>
      </Container>
    </div>
  );
}
