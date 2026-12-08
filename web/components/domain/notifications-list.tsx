"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, MailOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { apiFetch, messageOf } from "@/lib/api/client";
import { formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { NotificationItem } from "@/lib/types";

const TYPE_LABEL: Record<string, string> = {
  request_received: "درخواست جدید",
  request_accepted: "پذیرش درخواست",
  request_rejected: "رد درخواست",
  request_cancelled: "لغو درخواست",
  request_expired: "انقضای درخواست",
  payment_expired: "انقضای پرداخت",
  handover_code: "کد تحویل",
  return_code: "کد بازگشت",
  due_soon: "نزدیک شدن موعد",
  overdue: "تأخیر در بازگشت",
  renewal_requested: "درخواست تمدید",
  renewal_approved: "تأیید تمدید",
  renewal_rejected: "رد تمدید",
  rating_received: "امتیاز جدید",
  dispute_opened: "گشایش اختلاف",
  dispute_resolved: "حل اختلاف",
  dispute_message: "پیام اختلاف",
  system: "اطلاعیه",
};

export function NotificationsList({
  notifications,
  unreadOnly,
}: {
  notifications: NotificationItem[];
  unreadOnly: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [items, setItems] = useState(notifications);

  async function markOne(item: NotificationItem) {
    if (item.read) return;
    setBusy(item.id);
    try {
      await apiFetch(`/api/v1/notifications/${item.id}/read`, {
        method: "POST",
      });
      setItems((prev) =>
        unreadOnly
          ? prev.filter((n) => n.id !== item.id)
          : prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)),
      );
      router.refresh();
    } catch (error) {
      toast({ title: messageOf(error), tone: "danger" });
    } finally {
      setBusy(null);
    }
  }

  async function markAll() {
    setBusy("all");
    try {
      await apiFetch("/api/v1/notifications/read-all", { method: "POST" });
      if (unreadOnly) setItems([]);
      else setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      toast({ title: "همهٔ اطلاعیه‌ها خوانده شد.", tone: "success" });
      router.refresh();
    } catch (error) {
      toast({ title: messageOf(error), tone: "danger" });
    } finally {
      setBusy(null);
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border p-8 text-center">
        <Bell aria-hidden className="mx-auto mb-2 size-8 text-ink-subtle" />
        <p className="type-body text-ink">اطلاعیه‌ای وجود ندارد.</p>
        <p className="type-caption mt-1 text-ink-muted">
          {unreadOnly
            ? "همهٔ اطلاعیه‌ها خوانده شده‌اند."
            : "وقتی رویدادی در درخواست‌ها یا امانت‌های شما رخ دهد، اینجا نمایش داده می‌شود."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void markAll()}
          loading={busy === "all"}
        >
          <CheckCheck aria-hidden className="size-4" />
          خواندن همه
        </Button>
      </div>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li
            key={item.id}
            className={cn(
              "rounded-md border border-border bg-surface p-4",
              !item.read && "border-primary/30 bg-primary-soft/40",
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="type-caption rounded-pill bg-surface-muted px-2 py-0.5 text-ink-muted">
                    {TYPE_LABEL[item.type] ?? "اطلاعیه"}
                  </span>
                  {!item.read ? (
                    <span className="type-caption font-medium text-primary-hover">
                      خوانده‌نشده
                    </span>
                  ) : null}
                </div>
                <p className="type-body mt-1 font-medium text-ink">{item.title}</p>
                <p className="type-body-sm mt-0.5 text-ink-muted">{item.body}</p>
              </div>
              <time
                dateTime={item.created_at}
                className="type-caption shrink-0 text-ink-subtle"
              >
                {formatRelativeTime(item.created_at)}
              </time>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {item.target ? (
                <Link
                  href={item.target}
                  className="type-body-sm text-primary-hover hover:underline"
                >
                  مشاهده
                </Link>
              ) : null}
              {!item.read ? (
                <button
                  type="button"
                  onClick={() => void markOne(item)}
                  disabled={busy === item.id}
                  className="type-body-sm inline-flex items-center gap-1 text-ink-muted hover:text-ink disabled:opacity-50"
                >
                  <MailOpen aria-hidden className="size-4" />
                  {busy === item.id ? "در حال ثبت…" : "علامت‌گذاری به‌عنوان خوانده‌شده"}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
