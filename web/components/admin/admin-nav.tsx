"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BookOpenCheck,
  ClipboardList,
  LayoutDashboard,
  Landmark,
  LibraryBig,
  LogOut,
  MessageSquareText,
  Scale,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { status } from "@/lib/status";
import { cn } from "@/lib/cn";
import type { AdminRole } from "@/lib/types";

export interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  capability: string;
  match?: string;
  divider?: boolean;
}

const NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "داشبورد", icon: LayoutDashboard, capability: "all" },
  { href: "/admin/users", label: "کاربران", icon: Users, capability: "users" },
  { href: "/admin/admins", label: "مدیران", icon: ShieldCheck, capability: "admins" },
  { href: "/admin/books", label: "کتاب‌ها", icon: LibraryBig, capability: "books" },
  { href: "/admin/loans", label: "امانت‌ها", icon: BookOpenCheck, capability: "loans" },
  { href: "/admin/disputes", label: "اختلاف‌ها", icon: Scale, capability: "disputes" },
  {
    href: "/admin/ledgers/fund",
    label: "دفتر صندوق",
    icon: Wallet,
    capability: "fund_ledger",
    divider: true,
  },
  {
    href: "/admin/ledgers/platform",
    label: "دفتر سکو",
    icon: Landmark,
    capability: "platform_ledger",
  },
  {
    href: "/admin/audit-log",
    label: "گزارش ممیزی",
    icon: ScrollText,
    capability: "audit",
    divider: true,
  },
  { href: "/admin/sms-logs", label: "گزارش پیامک", icon: MessageSquareText, capability: "sms" },
  {
    href: "/admin/settings",
    label: "تنظیمات",
    icon: Settings,
    capability: "settings",
    divider: true,
  },
];

function activeFor(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNav({
  admin,
  capabilities,
}: {
  admin: { name: string; role: AdminRole };
  capabilities: string[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const allowed = NAV_ITEMS.filter(
    (item) => item.capability === "all" || capabilities.includes(item.capability),
  );

  async function logout() {
    setLoggingOut(true);
    try {
      await apiFetch("/api/v1/admin/auth/logout", { method: "POST" });
    } finally {
      router.push("/admin/login");
      router.refresh();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 px-2 md:px-1">
        <div className="min-w-0">
          <p className="type-body-sm truncate font-medium text-on-ink">{admin.name}</p>
          <p className="type-caption text-on-ink-muted">{status.adminRole(admin.role)}</p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          disabled={loggingOut}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-sm text-on-ink-muted hover:bg-on-ink/10 hover:text-on-ink disabled:opacity-50"
          aria-label="خروج از پنل"
          title="خروج از پنل"
        >
          <LogOut aria-hidden className="size-4" />
        </button>
      </div>

      <nav
        aria-label="ناوبری مدیریت"
        className="flex flex-wrap gap-1 pb-1 md:flex-col md:flex-nowrap md:pb-0"
      >
        {allowed.map((item) => {
          const Icon = item.icon;
          const active = activeFor(pathname, item.href);
          return (
            <div key={item.href} className="contents md:block">
              {item.divider ? (
                <div
                  aria-hidden
                  className="mx-2 hidden border-t border-on-ink-border md:my-2 md:block"
                />
              ) : null}
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "type-body-sm inline-flex shrink-0 items-center gap-2.5 rounded-sm px-3 py-2.5 text-on-ink-muted transition-colors hover:bg-on-ink/10 hover:text-on-ink",
                  "md:w-full",
                  active && "bg-on-ink/10 font-medium text-on-ink",
                )}
              >
                <Icon
                  aria-hidden
                  className={cn("size-4 shrink-0", active ? "text-on-ink" : "text-on-ink-muted")}
                />
                {item.label}
              </Link>
            </div>
          );
        })}
      </nav>

      <div className="hidden border-t border-on-ink-border pt-4 md:block">
        <p className="type-caption text-on-ink-muted/80">
          <ClipboardList aria-hidden className="mb-1 inline size-3.5" /> همهٔ اقدامات
          حساس در گزارش ممیزی ثبت می‌شود.
        </p>
        <button
          type="button"
          onClick={() => void logout()}
          disabled={loggingOut}
          className="type-body-sm mt-3 inline-flex w-full items-center gap-2 rounded-sm px-3 py-2.5 text-on-ink-muted hover:bg-on-ink/10 hover:text-on-ink disabled:opacity-50"
        >
          <LogOut aria-hidden className="size-4" />
          خروج از پنل
        </button>
      </div>
    </div>
  );
}
