import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { AdminAuthForm } from "@/components/admin/admin-auth-form";
import { getAdmin } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: "ورود مدیریت",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const admin = await getAdmin();
  if (admin) redirect("/admin");

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-surface-ink p-10 text-on-ink lg:flex">
        <Logo inverted />
        <div className="flex max-w-md flex-col gap-4">
          <p className="eyebrow-on-ink">اتاق عملیات</p>
          <p className="type-display text-on-ink">نظم پشت هر امانت.</p>
          <p className="type-body leading-7 text-on-ink-muted">
            این پنل برای پشتیبانی، بررسی اختلاف‌ها و نظارت مالی است. هر اقدام
            حساس با هویت عامل در گزارش ممیزی ثبت می‌شود.
          </p>
        </div>
        <p className="type-caption flex items-center gap-2 text-on-ink-muted">
          <ShieldCheck aria-hidden className="size-4" />
          دسترسی بر اساس نقش؛ نشست کارکنان جدا از نشست کاربران.
        </p>
      </aside>

      <main className="flex flex-col bg-background">
        <header className="flex h-16 items-center justify-between border-b border-border px-4 lg:justify-end lg:border-0">
          <div className="lg:hidden">
            <Logo />
          </div>
          <Link href="/" className="type-caption text-ink-muted hover:text-ink">
            بازگشت به سایت
          </Link>
        </header>
        <div className="flex flex-1 items-center justify-center px-4 py-10">
          <div className="flex w-full max-w-[400px] flex-col gap-6">
            <div className="flex flex-col gap-2">
              <p className="eyebrow">پنل مدیریت</p>
              <h1 className="type-h2 text-ink">ورود کارکنان</h1>
              <p className="type-body-sm text-ink-muted">
                ورود با شمارهٔ موبایل سازمانی و کد پیامکی انجام می‌شود.
              </p>
            </div>
            <AdminAuthForm next={next} />
          </div>
        </div>
      </main>
    </div>
  );
}
