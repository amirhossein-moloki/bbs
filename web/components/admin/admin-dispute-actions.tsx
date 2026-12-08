"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RadioGroup } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { adminApiFetch, messageOf } from "@/lib/api/client";
import { formatToman, toLatinDigits } from "@/lib/format";

export function AdminDisputeActions({
  disputeId,
  canClaim,
  canDecide,
  canPayout,
  compensationCapIrr,
}: {
  disputeId: string;
  canClaim: boolean;
  canDecide: boolean;
  canPayout: boolean;
  compensationCapIrr: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [claimBusy, setClaimBusy] = useState(false);
  const [decideOpen, setDecideOpen] = useState(false);
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [outcome, setOutcome] = useState("no_action");
  const [note, setNote] = useState("");
  const [amountToman, setAmountToman] = useState("");
  const [reference, setReference] = useState("");

  async function claim() {
    setClaimBusy(true);
    try {
      await adminApiFetch(`/api/v1/admin/disputes/${disputeId}/claim`, { method: "POST" });
      toast({ title: "پرونده به شما ارجاع شد", tone: "success" });
      router.refresh();
    } catch (caught) {
      toast({ title: messageOf(caught), tone: "danger" });
    } finally {
      setClaimBusy(false);
    }
  }

  async function decide() {
    const trimmed = note.trim();
    if (trimmed.length < 10) {
      setError("توضیح رأی باید حداقل ۱۰ نویسه باشد.");
      return;
    }
    let compensation: number | null = null;
    if (outcome === "compensate") {
      const toman = Number(toLatinDigits(amountToman).replace(/,/g, ""));
      if (!Number.isInteger(toman) || toman <= 0) {
        setError("مبلغ جبران باید عددی مثبت به تومان باشد.");
        return;
      }
      compensation = toman * 10;
      if (compensation > compensationCapIrr) {
        setError(`مبلغ نمی‌تواند از سقف ${formatToman(compensationCapIrr)} بیشتر باشد.`);
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      await adminApiFetch(`/api/v1/admin/disputes/${disputeId}/decision`, {
        method: "POST",
        body: {
          outcome,
          note: trimmed,
          compensation_amount_irr: compensation ?? undefined,
        },
      });
      toast({ title: "رأی ثبت شد", tone: "success" });
      setDecideOpen(false);
      router.refresh();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function payout() {
    if (reference.trim().length < 3) {
      setError("شناسهٔ پرداخت باید حداقل ۳ نویسه باشد.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await adminApiFetch(`/api/v1/admin/disputes/${disputeId}/payout-record`, {
        method: "POST",
        body: { reference: reference.trim() },
      });
      toast({ title: "پرداخت جبران خسارت ثبت شد", tone: "success" });
      setPayoutOpen(false);
      router.refresh();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canClaim ? (
        <Button variant="secondary" onClick={claim} loading={claimBusy}>
          ارجاع پرونده به من
        </Button>
      ) : null}
      {canDecide ? (
        <Button onClick={() => setDecideOpen(true)}>ثبت رأی</Button>
      ) : null}
      {canPayout ? (
        <Button onClick={() => setPayoutOpen(true)}>ثبت پرداخت جبران</Button>
      ) : null}

      <Dialog
        open={decideOpen}
        onOpenChange={(next) => {
          if (!busy) {
            setDecideOpen(next);
            setError(null);
          }
        }}
      >
        <DialogContent
          title="ثبت رأی پرونده"
          description="رأی شما برای هر دو طرف اعلان می‌شود و در گزارش ممیزی ثبت می‌گردد."
        >
          <div className="flex flex-col gap-4">
            <RadioGroup
              legend="نوع رأی"
              name="dispute-outcome"
              value={outcome}
              onValueChange={setOutcome}
              options={[
                {
                  value: "no_action",
                  label: "بدون اقدام",
                  hint: "پرونده بدون جبران خسارت بسته می‌شود.",
                },
                {
                  value: "compensate",
                  label: "جبران خسارت از صندوق",
                  hint: `حداکثر تا سقف ${formatToman(compensationCapIrr)}.`,
                },
              ]}
            />
            {outcome === "compensate" ? (
              <Input
                label="مبلغ جبران (تومان)"
                inputMode="numeric"
                value={amountToman}
                onChange={(event) => setAmountToman(event.target.value)}
                hint={`سقف مجاز: ${formatToman(compensationCapIrr)}`}
              />
            ) : null}
            <Textarea
              label="توضیح رأی (حداقل ۱۰ نویسه)"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={1500}
              error={error ?? undefined}
            />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setDecideOpen(false)} disabled={busy}>
                انصراف
              </Button>
              <Button onClick={decide} loading={busy}>
                ثبت رأی
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={payoutOpen}
        onOpenChange={(next) => {
          if (!busy) {
            setPayoutOpen(next);
            setError(null);
          }
        }}
      >
        <DialogContent
          title="ثبت پرداخت جبران خسارت"
          description="پس از پرداخت واقعی به ذی‌نفع، شناسهٔ تراکنش را اینجا ثبت کنید."
        >
          <div className="flex flex-col gap-4">
            <Input
              label="شناسهٔ تراکنش پرداخت"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              maxLength={100}
              error={error ?? undefined}
            />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setPayoutOpen(false)} disabled={busy}>
                انصراف
              </Button>
              <Button onClick={payout} loading={busy}>
                ثبت پرداخت
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
