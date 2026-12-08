"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Flag, Loader2, Send } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { useToast } from "@/components/ui/toast";
import { startChatTransport, mapRawMessage, type ChatConnection } from "@/lib/chat-transport";
import { apiFetch, messageOf } from "@/lib/api/client";
import { formatJalaliDateTime } from "@/lib/format";
import { validateMessageBody } from "@/lib/validation";
import { cn } from "@/lib/cn";
import type { ConversationDetail, Message } from "@/lib/types";

const CONNECTION_LABEL: Record<ChatConnection, string> = {
  connecting: "در حال اتصال…",
  live: "اتصال زنده برقرار است",
  polling: "به‌روزرسانی دوره‌ای (هر چند ثانیه)",
  offline: "اتصال قطع است؛ تلاش دوباره…",
};

const REPORT_REASONS = [
  { value: "abuse", label: "توهین یا رفتار نامناسب" },
  { value: "spam", label: "پیام تبلیغاتی یا مزاحمت" },
  { value: "other", label: "موضوع دیگر" },
];

function mergeMessages(previous: Message[], incoming: Message[]): Message[] {
  const map = new Map(previous.map((message) => [message.id, message]));
  for (const message of incoming) map.set(message.id, message);
  return [...map.values()].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );
}

export function ChatThread({
  conversation,
  viewerId,
}: {
  conversation: ConversationDetail;
  viewerId: string;
}) {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>(conversation.messages);
  const [connection, setConnection] = useState<ChatConnection>("connecting");
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [reportTarget, setReportTarget] = useState<Message | null>(null);
  const [reportReason, setReportReason] = useState("abuse");
  const [reportNote, setReportNote] = useState("");
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportBusy, setReportBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const countRef = useRef(messages.length);

  useEffect(() => {
    const transport = startChatTransport({
      conversationId: conversation.id,
      viewerId,
      onMessages: (incoming) => setMessages((prev) => mergeMessages(prev, incoming)),
      onConnection: setConnection,
    });
    return () => transport.stop();
  }, [conversation.id, viewerId]);

  useEffect(() => {
    if (messages.length !== countRef.current) {
      countRef.current = messages.length;
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages.length]);

  const grouped = useMemo(() => {
    const groups: { day: string; items: Message[] }[] = [];
    for (const message of messages) {
      const day = new Date(message.created_at).toDateString();
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.items.push(message);
      else groups.push({ day, items: [message] });
    }
    return groups;
  }, [messages]);

  async function send() {
    const error = validateMessageBody(draft);
    if (error) {
      setDraftError(error);
      return;
    }
    setDraftError(null);
    setSendError(null);
    setSending(true);
    try {
      const created = await apiFetch<{
        id: string;
        conversation_id: string;
        sender_id: string;
        body?: string;
        hidden: boolean;
        created_at: string;
      }>(`/api/v1/conversations/${conversation.id}/messages`, {
        method: "POST",
        body: { body: draft.trim() },
      });
      setMessages((prev) => mergeMessages(prev, [mapRawMessage(created, viewerId)]));
      setDraft("");
    } catch (err) {
      setSendError(messageOf(err));
    } finally {
      setSending(false);
    }
  }

  async function submitReport() {
    if (!reportTarget) return;
    setReportBusy(true);
    setReportError(null);
    try {
      await apiFetch(`/api/v1/messages/${reportTarget.id}/report`, {
        method: "POST",
        body: {
          reason: reportReason,
          note: reportNote.trim() || undefined,
        },
      });
      toast({ title: "گزارش شما ثبت شد.", tone: "success" });
      setReportTarget(null);
      setReportNote("");
    } catch (err) {
      setReportError(messageOf(err));
    } finally {
      setReportBusy(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100dvh-9rem)] flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        <Link
          href="/chats"
          className="type-body-sm inline-flex items-center gap-1 text-ink-muted hover:text-ink"
        >
          <ArrowRight aria-hidden className="size-4" />
          گفت‌وگوها
        </Link>
        <span className="type-caption inline-flex items-center gap-1.5 text-ink-muted">
          <span
            aria-hidden
            className={cn(
              "size-2 rounded-pill",
              connection === "live" && "bg-success",
              connection === "polling" && "bg-warning",
              connection === "connecting" && "bg-info",
              connection === "offline" && "bg-danger",
            )}
          />
          {CONNECTION_LABEL[connection]}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-4 py-4">
        <div className="flex items-center gap-3 rounded-md bg-surface-muted p-3">
          <Avatar
            name={conversation.counterparty.display_name}
            src={conversation.counterparty.avatar_url}
            size="md"
          />
          <div className="min-w-0 flex-1">
            <Link
              href={`/users/${conversation.counterparty.id}`}
              className="type-body font-medium text-ink hover:underline"
            >
              {conversation.counterparty.display_name}
            </Link>
            <p className="type-caption text-ink-muted">
              دربارهٔ «{conversation.book_title}»
            </p>
          </div>
          <div className="flex gap-2">
            <LinkButtonSmall href={`/requests/${conversation.request_id}`}>
              درخواست
            </LinkButtonSmall>
            {conversation.loan_id ? (
              <LinkButtonSmall href={`/loans/${conversation.loan_id}`}>امانت</LinkButtonSmall>
            ) : null}
          </div>
        </div>

        {!conversation.writable ? (
          <Alert tone="info" title="این گفت‌وگو بسته شده است">
            {conversation.closed_reason ??
              "با پایان وضعیت درخواست یا امانت، ارسال پیام جدید ممکن نیست."}
          </Alert>
        ) : null}

        {messages.length === 0 ? (
          <div className="rounded-md border border-dashed border-border p-6 text-center">
            <p className="type-body-sm text-ink">هنوز پیامی رد و بدل نشده است.</p>
            <p className="type-caption mt-1 text-ink-muted">
              برای هماهنگی تحویل کتاب، اولین پیام را بفرستید. شمارهٔ تماس را در
              پیام‌ها به اشتراک نگذارید.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4" aria-live="polite">
            {grouped.map((group) => (
              <div key={group.day} className="flex flex-col gap-2">
                <p className="type-caption mx-auto rounded-pill bg-surface-muted px-3 py-0.5 text-ink-muted">
                  {formatJalaliDateTime(group.items[0].created_at).replace(
                    /،?\s*\d{2}:\d{2}$/,
                    "",
                  )}
                </p>
                {group.items.map((message) => (
                  <div
                    key={message.id}
                    className={cn(
                      "flex max-w-[85%] gap-2",
                      message.mine ? "ms-auto flex-row-reverse" : "me-auto",
                    )}
                  >
                    <div
                      className={cn(
                        "rounded-md px-3 py-2",
                        message.mine
                          ? "bg-primary text-on-primary"
                          : "border border-border bg-surface text-ink",
                      )}
                    >
                      <p className="type-body-sm whitespace-pre-wrap break-words">
                        {message.body}
                      </p>
                      <p
                        className={cn(
                          "type-caption mt-1",
                          message.mine ? "text-on-primary/70" : "text-ink-subtle",
                        )}
                      >
                        {formatJalaliDateTime(message.created_at)}
                      </p>
                    </div>
                    {!message.mine ? (
                      <IconButton
                        label="گزارش پیام"
                        icon={Flag}
                        size="sm"
                        variant="ghost"
                        className="size-8 self-end text-ink-subtle"
                        onClick={() => {
                          setReportTarget(message);
                          setReportError(null);
                          setReportReason("abuse");
                        }}
                      />
                    ) : null}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        className="sticky bottom-0 -mx-1 border-t border-border bg-background/95 px-1 pb-[calc(env(safe-area-inset-bottom)+0.25rem)] pt-3 backdrop-blur"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        {sendError ? (
          <p className="type-caption mb-2 rounded-sm bg-danger-soft p-2 text-danger">
            {sendError} متن شما حفظ شده است؛ دوباره تلاش کنید.
          </p>
        ) : null}
        {!conversation.writable ? null : (
          <div className="flex items-end gap-2">
            <label htmlFor="chat-message" className="sr-only">
              پیام
            </label>
            <textarea
              id="chat-message"
              value={draft}
              maxLength={1000}
              rows={2}
              placeholder="پیام خود را بنویسید…"
              aria-invalid={draftError ? true : undefined}
              aria-describedby={draftError ? "chat-message-error" : undefined}
              onChange={(event) => {
                setDraft(event.target.value);
                if (draftError) setDraftError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send();
                }
              }}
              className="type-body min-h-11 flex-1 resize-none rounded-sm border border-border bg-surface px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
            />
            <Button type="submit" loading={sending} disabled={!draft.trim()}>
              {sending ? (
                <Loader2 aria-hidden className="size-4 animate-spin" />
              ) : (
                <Send aria-hidden className="size-4" />
              )}
              ارسال
            </Button>
          </div>
        )}
        {draftError ? (
          <p id="chat-message-error" className="type-caption mt-1 text-danger">
            {draftError}
          </p>
        ) : (
          <p className="type-caption mt-1 text-ink-subtle">
            Enter برای ارسال، Shift+Enter برای خط جدید. از ارسال شمارهٔ تماس در
            پیام خودداری کنید.
          </p>
        )}
      </form>

      <Dialog open={Boolean(reportTarget)} onOpenChange={(open) => !open && setReportTarget(null)}>
        <DialogContent
          title="گزارش پیام"
          description="گزارش شما برای بررسی به تیم پشتیبانی ارسال می‌شود."
        >
          <fieldset className="flex flex-col gap-2">
            <legend className="type-label mb-1 text-ink">دلیل گزارش</legend>
            {REPORT_REASONS.map((reason) => (
              <label key={reason.value} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="report-reason"
                  value={reason.value}
                  checked={reportReason === reason.value}
                  onChange={() => setReportReason(reason.value)}
                  className="size-5 accent-[var(--primary)]"
                />
                <span className="type-body text-ink">{reason.label}</span>
              </label>
            ))}
          </fieldset>
          <label className="mt-3 flex flex-col gap-1.5">
            <span className="type-label text-ink">توضیح (اختیاری)</span>
            <textarea
              value={reportNote}
              maxLength={300}
              rows={3}
              onChange={(event) => setReportNote(event.target.value)}
              className="type-body-sm rounded-sm border border-border bg-surface px-3 py-2 text-ink"
            />
          </label>
          {reportError ? (
            <p className="type-caption mt-2 text-danger">{reportError}</p>
          ) : null}
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReportTarget(null)} disabled={reportBusy}>
              انصراف
            </Button>
            <Button variant="danger" onClick={() => void submitReport()} loading={reportBusy}>
              ثبت گزارش
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function LinkButtonSmall({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="type-caption rounded-sm border border-border px-2 py-1 text-ink-muted hover:text-ink"
    >
      {children}
    </Link>
  );
}
