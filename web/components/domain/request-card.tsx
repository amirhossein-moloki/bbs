import Link from "next/link";
import { BookCover } from "@/components/common/book-cover";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/domain/status-badge";
import { RequestActions } from "@/components/domain/request-actions";
import { formatRelativeTime } from "@/lib/format";
import { status } from "@/lib/status";
import type { RequestItem } from "@/lib/types";

export interface RequestCardProps {
  request: RequestItem;
  canAccept?: boolean;
  canReject?: boolean;
  canCancel?: boolean;
}

export function RequestCard({ request, canAccept, canReject, canCancel }: RequestCardProps) {
  const incoming = request.role === "owner";
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <Link
          href={`/requests/${request.id}`}
          className="w-12 shrink-0"
          aria-label={`جزئیات درخواست ${request.book.title}`}
        >
          <BookCover title={request.book.title} src={request.book.cover_url} />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/requests/${request.id}`}
              className="type-body font-bold text-ink hover:underline"
            >
              {request.book.title}
            </Link>
            <StatusBadge meta={status.request(request.status)} />
          </div>
          <p className="type-caption text-ink-muted">{request.book.author}</p>
          <div className="flex items-center gap-2 pt-1">
            <Avatar
              name={request.counterparty.display_name}
              src={request.counterparty.avatar_url}
              size="sm"
            />
            <span className="type-body-sm text-ink">
              {incoming
                ? `${request.counterparty.display_name} درخواست امانت داده است`
                : `درخواست شما از ${request.counterparty.display_name}`}
            </span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 type-caption text-ink-muted">
            <span>ثبت: {formatRelativeTime(request.created_at)}</span>
            {request.status === "pending" ? (
              <span>مهلت پاسخ: {formatRelativeTime(request.expires_at)}</span>
            ) : null}
          </div>
        </div>
      </div>
      <div className="border-t border-border pt-3">
        <RequestActions
          requestId={request.id}
          role={request.role}
          status={request.status}
          conversationId={request.conversation_id}
          loanId={request.loan_id}
          canAccept={canAccept}
          canReject={canReject}
          canCancel={canCancel}
        />
      </div>
    </Card>
  );
}
