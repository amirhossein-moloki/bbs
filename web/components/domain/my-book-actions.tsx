"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExternalLink, MoreHorizontal, Pause, Pencil, Play, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { IconButton } from "@/components/ui/icon-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/toast";
import { apiFetch, messageOf } from "@/lib/api/client";
import type { BookCardItem } from "@/lib/types";

export function MyBookActions({ book }: { book: BookCardItem }) {
  const router = useRouter();
  const { toast } = useToast();
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const locked = book.availability === "on_loan" || book.availability === "awaiting_payment";
  const paused = book.availability === "paused";

  async function togglePause() {
    setBusy(true);
    try {
      await apiFetch(`/api/v1/books/${book.id}`, {
        method: "PATCH",
        body: { status: paused ? "active" : "paused" },
      });
      toast({
        title: paused ? "کتاب دوباره منتشر شد." : "کتاب موقتاً متوقف شد.",
        tone: "success",
      });
      router.refresh();
    } catch (error) {
      toast({ title: messageOf(error), tone: "danger" });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setDeleting(true);
    try {
      await apiFetch(`/api/v1/books/${book.id}`, { method: "DELETE" });
      toast({ title: "کتاب از فهرست شما حذف شد.", tone: "success" });
      setConfirmDelete(false);
      router.refresh();
    } catch (error) {
      toast({ title: messageOf(error), tone: "danger" });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex items-center gap-1">
      {locked ? (
        <span className="type-caption text-ink-subtle">در امانت</span>
      ) : (
        <button
          type="button"
          onClick={() => void togglePause()}
          disabled={busy}
          className="type-caption inline-flex items-center gap-1 rounded-sm px-2 py-1 text-ink-muted hover:bg-surface-muted hover:text-ink disabled:opacity-50"
        >
          {paused ? <Play aria-hidden className="size-3.5" /> : <Pause aria-hidden className="size-3.5" />}
          {paused ? "ادامه" : "توقف"}
        </button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton label="گزینه‌های کتاب" icon={MoreHorizontal} size="sm" variant="ghost" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {locked ? (
            <DropdownMenuItem disabled>
              <Pencil aria-hidden className="size-4" />
              ویرایش (در امانت)
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem asChild>
              <Link href={`/books/${book.id}/edit`}>
                <Pencil aria-hidden className="size-4" />
                ویرایش
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <Link href={`/books/${book.id}/detail-owner`}>
              <ExternalLink aria-hidden className="size-4" />
              صفحهٔ کتاب
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/requests">
              <ExternalLink aria-hidden className="size-4" />
              درخواست‌ها
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-danger data-[highlighted]:bg-danger-soft"
            disabled={locked}
            onSelect={() => setConfirmDelete(true)}
          >
            <Trash2 aria-hidden className="size-4" />
            حذف کتاب
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="حذف کتاب"
        description="کتاب از فهرست شما و نتایج جست‌وجو حذف می‌شود. این عمل قابل بازگشت نیست."
        confirmLabel="حذف کن"
        tone="danger"
        loading={deleting}
        onConfirm={remove}
      />
    </div>
  );
}
