import type { Metadata } from "next";
import { UserX } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { LinkButton } from "@/components/common/link-button";

export const metadata: Metadata = {
  title: "حساب مسدود",
};

export default function SuspendedPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <Logo showTagline />
      <span className="flex size-16 items-center justify-center rounded-pill bg-danger-soft text-danger">
        <UserX aria-hidden className="size-8" />
      </span>
      <div className="flex max-w-md flex-col gap-2">
        <h1 className="type-h2 text-ink">حساب شما موقتاً مسدود است</h1>
        <p className="type-body text-ink-muted">
          دسترسی این حساب به دلیل نقض قوانین امانت یا بررسی امنیتی محدود شده
          است. نشست‌های فعلی بسته شده‌اند و ورود دوباره تا رفع محدودیت ممکن نیست.
        </p>
        <p className="type-body-sm text-ink-muted">
          کانال رسمی پشتیبانی پس از راه‌اندازی عملیات اعلام می‌شود. تا آن زمان،
          از طریق همان کانالی که با پشتیبانی در ارتباط بوده‌اید پیگیری کنید.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <LinkButton href="/">صفحهٔ اصلی</LinkButton>
        <LinkButton href="/books" variant="secondary">
          مرور کتاب‌ها
        </LinkButton>
      </div>
    </main>
  );
}
