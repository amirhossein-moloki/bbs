import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { AdminNav } from "@/components/admin/admin-nav";
import { requireAdmin } from "@/lib/server/auth";
import { capabilitiesOf } from "@/server/mock/admin";

export const metadata: Metadata = {
  title: { default: "پنل مدیریت", template: "%s — پنل مدیریت" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const admin = await requireAdmin();
  const capabilities = capabilitiesOf(admin);

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="type-caption rounded-pill bg-ink px-2 py-0.5 text-surface">
              پنل مدیریت
            </span>
          </div>
          <Link href="/" className="type-caption text-ink-muted hover:text-ink">
            مشاهدهٔ سایت
          </Link>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-5 md:flex-row">
        <aside className="md:w-60 md:shrink-0">
          <AdminNav admin={{ name: admin.name, role: admin.role }} capabilities={capabilities} />
        </aside>
        <main id="main" className="min-w-0 flex-1 pb-16">
          {admin.role !== "admin" ? (
            <p className="type-caption mb-4 flex items-center gap-2 rounded-sm border border-border bg-surface-muted px-3 py-2 text-ink-muted">
              <ShieldAlert aria-hidden className="size-4" />
              دسترسی شما بر اساس نقش «{admin.role === "support" ? "پشتیبانی" : "بررسی‌کنندهٔ اختلاف"}»
              محدود شده است. اقدامات خارج از نقش شما مسدود می‌شود.
            </p>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
