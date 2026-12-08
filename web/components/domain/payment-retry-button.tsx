"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { apiFetch, messageOf } from "@/lib/api/client";

export function PaymentRetryButton({ loanId }: { loanId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function retry() {
    setBusy(true);
    try {
      const result = await apiFetch<{ redirect_url: string }>(
        `/api/v1/loans/${loanId}/payment`,
        { method: "POST" },
      );
      router.push(result.redirect_url);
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
