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
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
}

const NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "داشبورد", icon: LayoutDashboard, capability: "all" },
  { href: "/admin/users", label: "کاربران", icon: Users, capability: "users" },
  { href: "/admin/books", label: "کتاب‌ها", icon: LibraryBig, capability: "books" },
  { href: "/admin/loans", label: "امانت‌ها", icon: BookOpenCheck, capability: "loans" },
  { href: "/admin/disputes", label: "اختلاف‌ها", icon: Scale, capability: "disputes" },
  { href: "/admin/settings", label: "تنظیمات", icon: Settings, capability: "settings" },
  { href: "/admin/ledgers/fund", label: "دفتر صندوق", icon: Wallet, capability: "fund_ledger" },
  {
    href: "/admin/ledgers/platform",
    label: "دفتر سکو",
    icon: Landmark,
    capability: "platform_ledger",
  },
  { href: "/admin/audit-log", label: "گزارش ممیزی", icon: ScrollText, capability: "audit" },
  { href: "/admin/sms-logs", label: "گزارش پیامک", icon: MessageSquareText, capability: "sms" },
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
      <div className="rounded-md border border-border bg-surface p-3">
        <p className="type-body-sm font-medium text-ink">{admin.name}</p>
        <p className="type-caption text-ink-muted">{status.adminRole(admin.role)}</p>
      </div>

      <nav aria-label="ناوبری مدیریت" className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
        {allowed.map((item) => {
          const Icon = item.icon;
          const active = activeFor(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "type-body-sm inline-flex shrink-0 items-center gap-2 rounded-sm px-3 py-2 text-ink-muted hover:bg-surface-muted hover:text-ink",
                active && "bg-primary-soft font-medium text-primary-hover",
                item.capability === "sms" && "md:mt-4",
              )}
            >
              <Icon aria-hidden className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="hidden md:block">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void logout()}
          loading={loggingOut}
          className="w-full justify-start text-ink-muted"
        >
          <LogOut aria-hidden className="size-4" />
          خروج از پنل
        </Button>
      </div>

      <p className="type-caption hidden text-ink-subtle md:block">
        <ClipboardList aria-hidden className="mb-1 inline size-3.5" /> همهٔ اقدامات
        حساس در گزارش ممیزی ثبت می‌شود.
      </p>

      <div className="md:hidden">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void logout()}
          loading={loggingOut}
        >
          <LogOut aria-hidden className="size-4" />
          خروج
        </Button>
      </div>
    </div>
  );
}
