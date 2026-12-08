"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { adminApiFetch, messageOf } from "@/lib/api/client";

export function AdminUserSuspendAction({
  userId,
  suspended,
}: {
  userId: string;
  suspended: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (reason.trim().length < 5) {
      setError("دلیل باید حداقل ۵ نویسه باشد.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await adminApiFetch(`/api/v1/admin/users/${userId}/${suspended ? "unsuspend" : "suspend"}`, {
        method: "POST",
        body: { reason: reason.trim() },
      });
      toast({
        title: suspended ? "محدودیت کاربر برداشته شد" : "کاربر مسدود شد",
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
      <Button
        variant={suspended ? "primary" : "danger"}
        onClick={() => setOpen(true)}
        data-testid="admin-user-suspend"
      >
        {suspended ? "برداشتن مسدودی" : "مسدودکردن کاربر"}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={suspended ? "مسدودی این کاربر برداشته شود؟" : "این کاربر مسدود شود؟"}
        description={
          suspended
            ? "نشست‌های قبلی کاربر پیش‌تر باطل شده‌اند؛ با برداشتن مسدودی می‌تواند دوباره وارد شود."
            : "تمام نشست‌های فعال کاربر باطل می‌شوند و ورود او مسدود می‌شود. این اقدام در گزارش ممیزی ثبت می‌شود."
        }
        confirmLabel={suspended ? "برداشتن مسدودی" : "مسدودکردن"}
        tone={suspended ? "primary" : "danger"}
        loading={busy}
        onConfirm={submit}
      >
        <Textarea
          label="دلیل (برای گزارش ممیزی و اطلاع کاربر)"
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
