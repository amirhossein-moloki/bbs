"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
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
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="type-h2 text-ink">خطایی رخ داد</h1>
      <p className="type-body max-w-md text-ink-muted">
        صفحه به‌درستی بارگذاری نشد. می‌توانید دوباره تلاش کنید؛ اگر خطا ادامه
        داشت، کمی بعد سر بزنید.
      </p>
      {error.digest ? (
        <p className="type-caption text-ink-subtle" dir="ltr">
          {error.digest}
        </p>
      ) : null}
      <Button onClick={reset}>
        <RotateCcw aria-hidden className="size-4" />
        تلاش دوباره
      </Button>
    </main>
  );
}
