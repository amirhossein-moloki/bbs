import type { Metadata } from "next";
import { StatePage } from "@/components/layout/state-page";
import { LinkButton } from "@/components/common/link-button";

export const metadata: Metadata = {
  title: "دسترسی غیرمجاز",
};

export default async function ForbiddenPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const { from } = await searchParams;
  const admin = from === "admin";

  return (
    <StatePage
      asMain
      eyebrow="خطای دسترسی"
      code="۴۰۳"
      title="دسترسی شما به این بخش مجاز نیست"
      description={
        admin
          ? "نقش فعلی شما اجازهٔ دیدن این بخش از پنل مدیریت را ندارد. اگر فکر می‌کنید این محدودیت اشتباه است، با مدیر ارشد هماهنگ کنید."
          : "این صفحه فقط برای مالک یا دو طرف همان امانت قابل مشاهده است."
      }
      actions={
        admin ? (
          <>
            <LinkButton href="/admin">بازگشت به داشبورد مدیریت</LinkButton>
            <LinkButton href="/admin/login" variant="secondary">
              ورود با نقش دیگر
            </LinkButton>
          </>
        ) : (
          <>
            <LinkButton href="/dashboard">بازگشت به داشبورد</LinkButton>
            <LinkButton href="/books" variant="secondary">
              مرور کتاب‌ها
            </LinkButton>
          </>
        )
      }
    />
  );
}
