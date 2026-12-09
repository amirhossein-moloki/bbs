"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api/client";
import { copy } from "@/lib/copy";
import { cn } from "@/lib/cn";
import type { AccountViewer } from "@/components/layout/account-menu";

interface MenuGroup {
  title: string;
  links: { href: string; label: string }[];
}

const publicGroups: MenuGroup[] = [
  {
    title: "کتابخانه",
    links: [
      { href: "/books", label: "کتاب‌ها" },
      { href: "/how-it-works", label: "چطور کار می‌کند" },
    ],
  },
  {
    title: "قوانین",
    links: [
      { href: "/lending-rules", label: "قوانین امانت" },
      { href: "/fund-rules", label: "صندوق جبران خسارت" },
      { href: "/terms", label: "شرایط استفاده" },
      { href: "/privacy", label: "حریم خصوصی" },
    ],
  },
];

const memberGroups: MenuGroup[] = [
  {
    title: "حساب من",
    links: [
      { href: "/dashboard", label: copy.nav.dashboard },
      { href: "/my-books", label: copy.nav.myBooks },
      { href: "/requests", label: copy.nav.requests },
      { href: "/loans", label: copy.nav.loans },
      { href: "/chats", label: copy.nav.chats },
      { href: "/notifications", label: copy.nav.notifications },
      { href: "/disputes", label: copy.nav.disputes },
      { href: "/profile", label: copy.nav.profile },
    ],
  },
];

export function MobileMenu({ viewer }: { viewer: AccountViewer | null }) {
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const groups = viewer ? [...memberGroups, ...publicGroups] : publicGroups;

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await apiFetch("/api/v1/auth/logout", { method: "POST", retry: false });
    } finally {
      setOpen(false);
      // Full navigation clears Next.js client router cache for the signed-out session.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/auth");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-sm text-ink hover:bg-surface-muted lg:hidden"
          aria-label={copy.nav.openMenu}
        >
          <Menu aria-hidden className="size-6" />
        </button>
      </DialogTrigger>
      <DialogContent title="منو" variant="sheet" hideClose className="p-5">
        <DialogClose
          className="absolute end-4 top-4 inline-flex size-11 items-center justify-center rounded-sm text-ink-muted hover:bg-surface-muted"
          aria-label={copy.nav.closeMenu}
        >
          <X aria-hidden className="size-5" />
        </DialogClose>
        <div className="mt-2 flex flex-col gap-5 pb-6">
          {groups.map((group) => (
            <div key={group.title} className="flex flex-col gap-1">
              <p className="type-caption text-ink-muted">{group.title}</p>
              {group.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="type-body flex min-h-11 items-center rounded-sm px-2 text-ink hover:bg-surface-muted"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
          <div className="flex flex-col gap-2 border-t border-border pt-4">
            {viewer ? (
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className={cn(
                  "type-body flex min-h-11 items-center rounded-sm px-2 text-danger hover:bg-danger-soft disabled:opacity-50",
                )}
              >
                {loggingOut ? "در حال خروج…" : copy.nav.logout}
              </button>
            ) : (
              <Link
                href="/auth"
                onClick={() => setOpen(false)}
                className="type-body flex min-h-11 items-center justify-center rounded-sm bg-primary px-3 font-medium text-on-primary"
              >
                {copy.nav.login}
              </Link>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
