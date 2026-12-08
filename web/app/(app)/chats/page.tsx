import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { requireViewer } from "@/lib/server/auth";
import { listConversations } from "@/lib/server/data";
import { formatRelativeTime, toPersianDigits } from "@/lib/format";

export const metadata: Metadata = { title: "گفت‌وگوها" };
export const dynamic = "force-dynamic";

export default async function ChatsPage() {
  await requireViewer();
  const conversations = await listConversations();

  return (
    <Container size="reading">
      <PageHeader
        title="گفت‌وگوها"
        description="پیام‌های هماهنگی تحویل، بازگشت و اختلاف‌ها."
      />

      {conversations.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-8 text-center">
          <MessagesSquare aria-hidden className="mx-auto mb-2 size-8 text-ink-subtle" />
          <p className="type-body text-ink">گفت‌وگویی ندارید.</p>
          <p className="type-caption mt-1 text-ink-muted">
            با ثبت درخواست امانت، گفت‌وگو با صاحب کتاب ایجاد می‌شود.
          </p>
          <Link href="/books" className="type-body-sm mt-4 inline-block text-primary-hover hover:underline">
            جست‌وجوی کتاب
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-md border border-border bg-surface">
          {conversations.map((conversation) => (
            <li key={conversation.id}>
              <Link
                href={`/chats/${conversation.id}`}
                className="flex items-center gap-3 p-4 hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
              >
                <Avatar
                  name={conversation.counterparty.display_name}
                  src={conversation.counterparty.avatar_url}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="type-body truncate font-medium text-ink">
                      {conversation.counterparty.display_name}
                    </p>
                    <time
                      dateTime={conversation.updated_at}
                      className="type-caption shrink-0 text-ink-subtle"
                    >
                      {formatRelativeTime(conversation.updated_at)}
                    </time>
                  </div>
                  <p className="type-caption text-ink-muted">{conversation.book_title}</p>
                  <p className="type-body-sm mt-0.5 truncate text-ink-muted">
                    {conversation.last_message}
                  </p>
                </div>
                {conversation.unread_count > 0 ? (
                  <span
                    className="type-caption inline-flex min-w-6 items-center justify-center rounded-pill bg-primary px-1.5 py-0.5 text-on-primary"
                    aria-label={`${toPersianDigits(conversation.unread_count)} پیام خوانده‌نشده`}
                  >
                    {toPersianDigits(conversation.unread_count)}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
