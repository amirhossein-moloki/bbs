"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Money } from "@/components/format/money";
import { apiFetch, messageOf } from "@/lib/api/client";

export function MockGateway({
  loanId,
  paymentId,
  amountIrr,
}: {
  loanId: string;
  paymentId: string;
  amountIrr: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"success" | "failure" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function complete(success: boolean) {
    setBusy(success ? "success" : "failure");
    setError(null);
    try {
      await apiFetch("/api/v1/payments/mock/complete", {
        method: "POST",
        body: { payment_id: paymentId, success },
      });
      router.push(
        `/payment/result?loan=${encodeURIComponent(loanId)}&payment=${encodeURIComponent(paymentId)}`,
      );
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Alert tone="warning" title="درگاه آزمایشی — پرداخت واقعی انجام نمی‌شود">
        این صفحه شبیه‌سازی درگاه پرداخت است و فقط برای محیط توسعه/نمایش است. هیچ
        مبلغی از حساب شما کسر نمی‌شود. نتیجهٔ پرداخت واقعی فقط پس از اتصال درگاه
        زیبال و تأیید سرور معتبر است.
      </Alert>

      <div className="flex flex-col gap-1 border-y border-border py-5">
        <p className="type-caption inline-flex items-center gap-1 text-ink-muted">
          <FlaskConical aria-hidden className="size-4" />
          پرداخت هزینهٔ مشارکت
        </p>
        <p className="type-h2 tabular-nums text-ink">
          <Money irr={amountIrr} />
        </p>
        <p className="type-caption text-ink-muted">
          شمارهٔ پرداخت آزمایشی: <span dir="ltr">{paymentId}</span>
        </p>
      </div>

      {error ? (
        <Alert tone="danger" title="عملیات ناموفق">
          {error}
        </Alert>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <Button
          onClick={() => void complete(true)}
          loading={busy === "success"}
          disabled={busy !== null}
        >
          تأیید پرداخت (آزمایشی)
        </Button>
        <Button
          variant="secondary"
          onClick={() => void complete(false)}
          loading={busy === "failure"}
          disabled={busy !== null}
        >
          انصراف از پرداخت
        </Button>
      </div>
      <p className="type-caption text-ink-subtle">
        با انتخاب هر گزینه، نتیجه در سرور ثبت می‌شود و سپس به صفحهٔ نتیجه
        هدایت می‌شوید. وضعیت نهایی از سرور خوانده می‌شود، نه از آدرس صفحه.
      </p>
    </div>
  );
}
