import type { Metadata } from "next";
import { StatePage } from "@/components/layout/state-page";
import { LinkButton } from "@/components/common/link-button";

export const metadata: Metadata = {
  title: "حساب مسدود",
};

export default function SuspendedPage() {
  return (
    <StatePage
      asMain
      eyebrow="محدودیت حساب"
      code="!"
      title="حساب شما موقتاً مسدود است"
      description="دسترسی این حساب به دلیل نقض قوانین امانت یا بررسی امنیتی محدود شده است. نشست‌های فعلی بسته شده‌اند و ورود دوباره تا رفع محدودیت ممکن نیست."
      footer={
        <p className="type-body-sm text-ink-muted">
          کانال رسمی پشتیبانی پس از راه‌اندازی عملیات اعلام می‌شود. تا آن زمان،
          از طریق همان کانالی که با پشتیبانی در ارتباط بوده‌اید پیگیری کنید.
        </p>
      }
      actions={
        <>
          <LinkButton href="/">صفحهٔ اصلی</LinkButton>
          <LinkButton href="/books" variant="secondary">
            مرور کتاب‌ها
          </LinkButton>
        </>
      }
    />
  );
}
