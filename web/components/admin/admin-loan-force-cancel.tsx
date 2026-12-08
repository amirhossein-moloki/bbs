"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { adminApiFetch, messageOf } from "@/lib/api/client";
import { Money } from "@/components/format/money";

export function AdminLoanForceCancel({
  loanId,
  bookTitle,
  paymentPaid,
  handoverDone,
  refundAmountIrr,
}: {
  loanId: string;
  bookTitle: string;
  paymentPaid: boolean;
  handoverDone: boolean;
  refundAmountIrr: number | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refundable = paymentPaid && !handoverDone;

  async function submit() {
    if (reason.trim().length < 5) {
      setError("دلیل باید حداقل ۵ نویسه باشد.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await adminApiFetch(`/api/v1/admin/loans/${loanId}/force-cancel`, {
        method: "POST",
        body: { reason: reason.trim() },
      });
      toast({
        title: refundable ? "امانت لغو و هزینهٔ مشارکت بازگردانده شد" : "امانت لغو شد",
        tone: "success",
      });
      setOpen(false);
      setReason("");
      router.refresh();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        لغو اجباری امانت
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`امانت «${bookTitle}» لغو شود؟`}
        description={
          refundable
            ? "هزینهٔ مشارکت پرداخت‌شده به‌صورت کامل (سهم صندوق و سکو) بازگردانده می‌شود و ورودی معکوس در دفاتر ثبت خواهد شد. هر دو طرف پیام دریافت می‌کنند."
            : handoverDone
              ? "پس از تحویل کتاب، هزینهٔ مشارکت بازگشت‌پذیر نیست. این اقدام فقط وضعیت امانت را می‌بندد."
              : "این امانت بدون بازگشت وجه بسته می‌شود. هر دو طرف پیام دریافت می‌کنند."
        }
        confirmLabel="لغو اجباری"
        tone="danger"
        loading={busy}
        onConfirm={submit}
      >
        {refundable && refundAmountIrr != null && refundAmountIrr > 0 ? (
          <p className="type-body-sm mb-3 rounded-sm bg-warning-soft px-3 py-2 text-ink">
            مبلغ بازگشتی: <Money irr={refundAmountIrr} />
          </p>
        ) : null}
        <Textarea
          label="دلیل (برای گزارش ممیزی و اطلاع طرفین)"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={300}
          hint="حداقل ۵ و حداکثر ۳۰۰ نویسه."
          error={error ?? undefined}
        />
      </ConfirmDialog>
    </>
  );
}
