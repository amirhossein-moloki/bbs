"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Bell,
  BookMarked,
  LogOut,
  MessagesSquare,
  UserRound,
  LayoutDashboard,
  ChevronDown,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiFetch } from "@/lib/api/client";
import { copy } from "@/lib/copy";

export interface AccountViewer {
  display_name: string;
  avatar_url: string | null;
  unread_notifications: number;
}

export function AccountMenu({ viewer }: { viewer: AccountViewer }) {
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await apiFetch("/api/v1/auth/logout", { method: "POST", retry: false });
    } finally {
      // Full navigation clears Next.js client router cache for the signed-out session.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/auth");
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex h-11 items-center gap-1.5 rounded-pill pe-1 ps-1.5 hover:bg-surface-muted"
        aria-label="منوی حساب کاربری"
      >
        <Avatar name={viewer.display_name} src={viewer.avatar_url} size="sm" />
        <ChevronDown aria-hidden className="size-4 text-ink-muted" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-52">
        <DropdownMenuLabel className="truncate">{viewer.display_name}</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link href="/dashboard">
            <LayoutDashboard aria-hidden className="size-4" />
            {copy.nav.dashboard}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserRound aria-hidden className="size-4" />
            {copy.nav.profile}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/my-books">
            <BookMarked aria-hidden className="size-4" />
            {copy.nav.myBooks}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/chats">
            <MessagesSquare aria-hidden className="size-4" />
            {copy.nav.chats}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/notifications" className="justify-between">
            <span className="flex items-center gap-2">
              <Bell aria-hidden className="size-4" />
              {copy.nav.notifications}
            </span>
            {viewer.unread_notifications > 0 ? (
              <span className="inline-flex min-w-5 items-center justify-center rounded-pill bg-danger px-1.5 type-caption text-white">
                {viewer.unread_notifications.toLocaleString("fa-IR")}
              </span>
            ) : null}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-danger focus:bg-danger-soft"
          disabled={loggingOut}
          onSelect={(event) => {
            event.preventDefault();
            void handleLogout();
          }}
        >
          <LogOut aria-hidden className="size-4" />
          {loggingOut ? "در حال خروج…" : copy.nav.logout}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
