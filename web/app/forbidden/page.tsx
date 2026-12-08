import type { Metadata } from "next";
import { ShieldX } from "lucide-react";
import { Logo } from "@/components/layout/logo";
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
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <Logo showTagline />
      <span className="flex size-16 items-center justify-center rounded-pill bg-danger-soft text-danger">
        <ShieldX aria-hidden className="size-8" />
      </span>
      <div className="flex max-w-md flex-col gap-2">
        <p className="type-caption font-medium text-ink-muted">خطای ۴۰۳</p>
        <h1 className="type-h2 text-ink">دسترسی شما به این بخش مجاز نیست</h1>
        <p className="type-body text-ink-muted">
          {admin
            ? "نقش فعلی شما اجازهٔ دیدن این بخش از پنل مدیریت را ندارد. اگر فکر می‌کنید این محدودیت اشتباه است، با مدیر ارشد هماهنگ کنید."
            : "این صفحه فقط برای مالک یا دو طرف همان امانت قابل مشاهده است."}
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {admin ? (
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
        )}
      </div>
    </main>
  );
}
