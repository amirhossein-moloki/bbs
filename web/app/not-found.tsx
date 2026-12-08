import type { Metadata } from "next";
import { Compass } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { LinkButton } from "@/components/common/link-button";

export const metadata: Metadata = {
  title: "صفحه پیدا نشد",
};

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <Logo showTagline />
      <span className="flex size-16 items-center justify-center rounded-pill bg-primary-soft text-primary-hover">
        <Compass aria-hidden className="size-8" />
      </span>
      <div className="flex max-w-md flex-col gap-2">
        <p className="type-caption font-medium text-ink-muted">خطای ۴۰۴</p>
        <h1 className="type-h2 text-ink">صفحه‌ای که دنبالش بودید پیدا نشد</h1>
        <p className="type-body text-ink-muted">
          ممکن است نشانی اشتباه باشد یا این مورد حذف یا پنهان شده باشد. اگر فکر
          می‌کنید اشتباهی رخ داده، از صفحهٔ کتاب‌ها دوباره تلاش کنید.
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
