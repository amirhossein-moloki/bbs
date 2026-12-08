import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/layout/container";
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
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="border-b border-border">
        <Container className="flex h-16 items-center justify-between">
          <Logo />
          <Link href="/" className="type-caption text-ink-muted hover:text-ink">
            بازگشت به سایت
          </Link>
        </Container>
      </header>
      <main id="main" className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm rounded-md border border-border bg-surface p-6 shadow-card">
          <h1 className="type-h2 text-ink">ورود کارکنان</h1>
          <p className="type-body-sm mb-5 mt-1 text-ink-muted">
            پنل مدیریت کتابخانهٔ آرام. ورود با شمارهٔ موبایل سازمانی و کد پیامکی
            انجام می‌شود.
          </p>
          <AdminAuthForm next={next} />
        </div>
      </main>
    </div>
  );
}
