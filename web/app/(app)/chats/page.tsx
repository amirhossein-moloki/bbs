import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { LinkButton } from "@/components/common/link-button";
import { EmptyState } from "@/components/ui/empty-state";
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
        eyebrow="ارتباط"
        title="گفت‌وگوها"
        description="پیام‌های هماهنگی تحویل، بازگشت و اختلاف‌ها."
      />

      {conversations.length === 0 ? (
        <EmptyState
          icon={MessagesSquare}
          title="گفت‌وگویی ندارید"
          hint="با ثبت درخواست امانت، گفت‌وگو با صاحب کتاب ایجاد می‌شود."
          action={
            <LinkButton href="/books" size="sm">
              جست‌وجوی کتاب
            </LinkButton>
          }
        />
      ) : (
        <ul className="mt-6 flex flex-col divide-y divide-border border-y border-border">
          {conversations.map((conversation) => (
            <li key={conversation.id}>
              <Link
                href={`/chats/${conversation.id}`}
                className="flex items-center gap-3 py-4 hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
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
