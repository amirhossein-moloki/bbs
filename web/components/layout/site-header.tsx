import Link from "next/link";
import { Bell, Search } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Logo } from "@/components/layout/logo";
import { NavLinks } from "@/components/layout/nav-links";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { AccountMenu, type AccountViewer } from "@/components/layout/account-menu";
import { LinkButton } from "@/components/common/link-button";
import { copy } from "@/lib/copy";

const publicItems = [
  { href: "/books", label: "کتاب‌ها" },
  { href: "/how-it-works", label: "چطور کار می‌کند" },
  { href: "/lending-rules", label: "قوانین امانت" },
];

const memberItems = [
  { href: "/dashboard", label: copy.nav.dashboard },
  { href: "/books", label: copy.nav.books, match: ["/books"] },
  { href: "/my-books", label: "کتاب‌های من" },
  { href: "/requests", label: copy.nav.requests },
  { href: "/loans", label: copy.nav.loans },
  { href: "/chats", label: copy.nav.chats },
];

export function SiteHeader({ viewer }: { viewer: AccountViewer | null }) {
  return (
    <header className="sticky top-0 z-sticky border-b border-border bg-background/92 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-4 md:h-[72px]">
        <div className="flex items-center gap-8">
          <Logo />
          <div className="hidden md:block">
            <NavLinks items={viewer ? memberItems : publicItems} />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            href="/books"
            aria-label="جست‌وجوی کتاب"
            className="hidden size-11 items-center justify-center rounded-sm text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink md:inline-flex"
          >
            <Search aria-hidden className="size-5" />
          </Link>
          {viewer ? (
            <>
              <Link
                href="/notifications"
                aria-label={`اعلان‌ها${viewer.unread_notifications > 0 ? `، ${viewer.unread_notifications.toLocaleString("fa-IR")} خوانده‌نشده` : ""}`}
                className="relative inline-flex size-11 items-center justify-center rounded-sm text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                <Bell aria-hidden className="size-5" />
                {viewer.unread_notifications > 0 ? (
                  <span
                    aria-hidden
                    className="absolute end-1.5 top-1.5 inline-flex min-w-4.5 items-center justify-center rounded-pill bg-danger px-1 text-[10px] leading-4 text-white"
                  >
                    {viewer.unread_notifications > 9
                      ? "۹+"
                      : viewer.unread_notifications.toLocaleString("fa-IR")}
                  </span>
                ) : null}
              </Link>
              <div className="hidden md:block">
                <AccountMenu viewer={viewer} />
              </div>
            </>
          ) : (
            <LinkButton href="/auth" size="sm" className="hidden md:inline-flex">
              {copy.nav.login}
            </LinkButton>
          )}
          <MobileMenu viewer={viewer} />
        </div>
      </Container>
    </header>
  );
}
