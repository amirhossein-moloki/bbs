import type { Metadata } from "next";
import { StatePage } from "@/components/layout/state-page";
import { LinkButton } from "@/components/common/link-button";

export const metadata: Metadata = {
  title: "صفحه پیدا نشد",
};

export default function NotFound() {
  return (
    <StatePage
      eyebrow="خطای مسیر"
      code="۴۰۴"
      title="صفحه‌ای که دنبالش بودید پیدا نشد"
      description="ممکن است نشانی اشتباه باشد یا این مورد حذف یا پنهان شده باشد. اگر فکر می‌کنید اشتباهی رخ داده، از صفحهٔ کتاب‌ها دوباره تلاش کنید."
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
