"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { apiFetch, messageOf } from "@/lib/api/client";
import { paymentNavigationTarget, type PaymentInitResponse } from "@/lib/payment";

export function PaymentRetryButton({ loanId }: { loanId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function retry() {
    setBusy(true);
    try {
      const result = await apiFetch<PaymentInitResponse>(
        `/api/v1/loans/${loanId}/payment`,
        { method: "POST" },
      );
      const nav = paymentNavigationTarget(loanId, result);
      if (nav.mode === "internal") router.push(nav.url);
      else window.location.assign(nav.url);
    } catch (error) {
      toast({ title: messageOf(error), tone: "danger" });
      setBusy(false);
    }
  }

  return (
    <Button onClick={() => void retry()} loading={busy}>
      تلاش دوباره برای پرداخت
    </Button>
  );
}
