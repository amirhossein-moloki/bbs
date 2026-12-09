import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ExternalLink, ShieldAlert } from "lucide-react";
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
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="bg-surface-ink text-on-ink lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto">
        <div className="flex h-16 items-center gap-3 border-b border-on-ink-border px-5">
          <Logo inverted />
          <span className="type-caption rounded-pill bg-on-ink/10 px-2 py-0.5 text-on-ink">
            پنل مدیریت
          </span>
        </div>
        <div className="px-3 py-3 lg:px-4 lg:py-5">
          <AdminNav
            admin={{ name: admin.name, role: admin.role }}
            capabilities={capabilities}
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-sticky border-b border-border bg-background/92 backdrop-blur">
          <div className="flex h-14 items-center justify-between gap-3 px-4 lg:px-8">
            <p className="type-caption truncate text-ink-muted">
              فضای کاری عملیات — دسترسی بر اساس نقش شما اعمال می‌شود.
            </p>
            <Link
              href="/"
              className="type-caption inline-flex shrink-0 items-center gap-1 text-ink-muted hover:text-ink"
            >
              <ExternalLink aria-hidden className="size-3.5" />
              مشاهدهٔ سایت
            </Link>
          </div>
        </header>

        <main id="main" className="min-w-0 flex-1 px-4 py-6 pb-16 lg:px-8 lg:py-8">
          {admin.role !== "admin" ? (
            <p className="type-caption mb-5 flex items-center gap-2 border-s-2 border-border-strong bg-surface-muted px-3 py-2 text-ink-muted">
              <ShieldAlert aria-hidden className="size-4 shrink-0" />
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
