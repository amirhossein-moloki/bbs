"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { StatePage } from "@/components/layout/state-page";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("page_error", error.digest ?? "unknown");
  }, [error]);

  return (
    <StatePage
      eyebrow="خطای غیرمنتظره"
      code="۵۰۰"
      title="خطایی رخ داد"
      description="صفحه به‌درستی بارگذاری نشد. می‌توانید دوباره تلاش کنید؛ اگر خطا ادامه داشت، کمی بعد سر بزنید."
      footer={
        error.digest ? (
          <p className="type-caption text-ink-subtle" dir="ltr">
            {error.digest}
          </p>
        ) : null
      }
      actions={
        <Button onClick={reset}>
          <RotateCcw aria-hidden className="size-4" />
          تلاش دوباره
        </Button>
      }
    />
  );
}
