"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { adminApiFetch, messageOf } from "@/lib/api/client";

export function AdminBookVisibilityAction({
  bookId,
  hidden,
  title,
  size,
  variant,
}: {
  bookId: string;
  hidden: boolean;
  title: string;
  size?: ButtonProps["size"];
  variant?: ButtonProps["variant"];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const trimmed = reason.trim();
    if (!hidden && trimmed.length < 3) {
      setError("برای پنهان‌کردن، دلیل حداقل ۳ نویسه لازم است.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await adminApiFetch(`/api/v1/admin/books/${bookId}/${hidden ? "unhide" : "hide"}`, {
        method: "POST",
        body: { reason: trimmed || "بازبینی توسط پشتیبانی" },
      });
      toast({
        title: hidden ? "کتاب دوباره منتشر شد" : "کتاب پنهان شد",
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
        size={size}
        variant={variant ?? (hidden ? "primary" : "danger")}
        onClick={() => setOpen(true)}
      >
        {hidden ? "بازگرداندن به فهرست" : "پنهان‌کردن کتاب"}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={hidden ? `«${title}» دوباره منتشر شود؟` : `«${title}» پنهان شود؟`}
        description={
          hidden
            ? "کتاب دوباره در فهرست عمومی نمایش داده می‌شود و صاحب آن اطلاع می‌گیرد."
            : "کتاب از فهرست عمومی حذف می‌شود و صاحب آن پیام همراه با دلیل دریافت می‌کند. امانت‌های در جریان تغییر نمی‌کنند."
        }
        confirmLabel={hidden ? "انتشار دوباره" : "پنهان‌کردن"}
        tone={hidden ? "primary" : "danger"}
        loading={busy}
        onConfirm={submit}
      >
        <Textarea
          label={hidden ? "توضیح (اختیاری)" : "دلیل پنهان‌سازی (الزامی)"}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={300}
          error={error ?? undefined}
        />
      </ConfirmDialog>
    </>
  );
}
