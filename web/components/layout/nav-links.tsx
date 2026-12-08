"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Inbox,
  LayoutDashboard,
  LibraryBig,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/cn";

export interface NavItem {
  href: string;
  label: string;
  match?: readonly string[];
}

function isActive(pathname: string, item: NavItem): boolean {
  const prefixes = item.match ?? [item.href];
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function NavLinks({
  items,
  className,
  itemClassName,
}: {
  items: NavItem[];
  className?: string;
  itemClassName?: string;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="ناوبری اصلی" className={cn("flex items-center gap-1", className)}>
      {items.map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "type-body-sm inline-flex h-10 items-center rounded-sm px-3 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink",
              active && "bg-primary-soft font-medium text-primary-hover",
              itemClassName,
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

const bottomItems = [
  { href: "/dashboard", label: "داشبورد", Icon: LayoutDashboard, match: ["/dashboard"] },
  { href: "/books", label: "کتاب‌ها", Icon: LibraryBig, match: ["/books"] },
  { href: "/requests", label: "درخواست‌ها", Icon: Inbox, match: ["/requests"] },
  { href: "/loans", label: "امانت‌ها", Icon: BookOpen, match: ["/loans"] },
  { href: "/profile", label: "پروفایل", Icon: UserRound, match: ["/profile"] },
] as const;

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="ناوبری پایین"
      className="fixed inset-x-0 bottom-0 z-sticky border-t border-border bg-surface-elevated pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {bottomItems.map((item) => {
          const active = isActive(pathname, item);
          const Icon = item.Icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-0.5 type-caption text-ink-muted",
                  active && "font-medium text-primary-hover",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-12 items-center justify-center rounded-pill",
                    active && "bg-primary-soft",
                  )}
                >
                  <Icon aria-hidden className="size-5" />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
