"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Money } from "@/components/format/money";
import { useToast } from "@/components/ui/toast";
import { apiFetch, messageOf } from "@/lib/api/client";
import type { RequestItem } from "@/lib/types";

export function RequestLoanButton({
  bookId,
  feeIrr,
  durationDays,
}: {
  bookId: string;
  feeIrr: number;
  durationDays: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      const request = await apiFetch<RequestItem>(`/api/v1/books/${bookId}/requests`, {
        method: "POST",
      });
      toast({ title: "درخواست شما ثبت شد.", tone: "success" });
      router.push(`/requests/${request.id}`);
      router.refresh();
    } catch (error) {
      toast({ title: messageOf(error), tone: "danger" });
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size="lg" onClick={() => setOpen(true)}>
        <BookPlus aria-hidden className="size-5" />
        درخواست امانت
      </Button>
      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent
          title="درخواست امانت این کتاب"
          description="درخواست برای صاحب کتاب ارسال می‌شود و تا ۴۸ ساعت منتظر پاسخ می‌ماند."
        >
          <div className="flex flex-col gap-4">
            <dl className="grid gap-2 rounded-md border border-border bg-surface-muted p-4 type-body-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-ink-muted">مدت امانت</dt>
                <dd className="text-ink">
                  {durationDays.toLocaleString("fa-IR")} روز
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-muted">هزینهٔ مشارکت</dt>
                <dd className="font-bold text-ink">
                  <Money irr={feeIrr} />
                </dd>
              </div>
            </dl>
            <p className="type-caption text-ink-muted">
              این مبلغ اجارهٔ کتاب نیست؛ هزینهٔ ثابت مشارکت در صندوق جبران خسارت
              است و فقط پس از پذیرش درخواست و پیش از تحویل قابل پرداخت و بازگشت
              است. اگر کتاب در دسترس نباشد یا سقف امانت‌های فعال شما پر باشد،
              درخواست ثبت نمی‌شود.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
                انصراف
              </Button>
              <Button onClick={submit} loading={busy}>
                ارسال درخواست
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
