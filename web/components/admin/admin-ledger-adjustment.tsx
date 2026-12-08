"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { adminApiFetch, messageOf } from "@/lib/api/client";
import { formatToman, toLatinDigits } from "@/lib/format";

export function AdminLedgerAdjustment({ ledger }: { ledger: "fund" | "platform" }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [amountToman, setAmountToman] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const raw = toLatinDigits(amountToman).replace(/[,٬\s]/g, "").replace(/[−–]/g, "-");
  const parsed = raw === "" || raw === "-" ? null : Number(raw);
  const previewIrr = parsed !== null && Number.isFinite(parsed) ? Math.round(parsed * 10) : null;

  async function submit() {
    if (parsed === null || !Number.isInteger(parsed) || parsed === 0) {
      setError("مبلغ باید عدد صحیح و غیرصفر باشد.");
      return;
    }
    if (note.trim().length < 5) {
      setError("یادداشت باید حداقل ۵ نویسه باشد.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await adminApiFetch(`/api/v1/admin/ledgers/adjustment`, {
        method: "POST",
        body: { ledger, amount_irr: Math.round(parsed * 10), note: note.trim() },
      });
      toast({ title: "اصلاح دفتر ثبت شد", tone: "success" });
      setOpen(false);
      setAmountToman("");
      setNote("");
      router.refresh();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        ثبت اصلاح دستی
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!busy) {
            setOpen(next);
            setError(null);
          }
        }}
      >
        <DialogContent
          title="ثبت اصلاح دستی دفتر"
          description="دفترها حذف یا ویرایش نمی‌شوند؛ هر اصلاح یک ردیف جدید با یادداشت و نام شما ثبت می‌کند."
        >
          <div className="flex flex-col gap-4">
            <Input
              label="مبلغ (تومان) — منفی برای کاهش"
              inputMode="numeric"
              value={amountToman}
              onChange={(event) => setAmountToman(event.target.value)}
              hint="مثال: ۲۰۰۰۰ یا -۵۰۰۰"
            />
            {previewIrr !== null && previewIrr !== 0 ? (
              <p className="type-body-sm rounded-sm bg-surface-muted px-3 py-2 text-ink">
                اثر روی موجودی: {previewIrr > 0 ? "+" : "−"}
                {formatToman(Math.abs(previewIrr))}
              </p>
            ) : null}
            <Textarea
              label="یادداشت (دلیل اصلاح)"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={300}
              error={error ?? undefined}
            />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
                انصراف
              </Button>
              <Button onClick={submit} loading={busy}>
                ثبت اصلاح
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
