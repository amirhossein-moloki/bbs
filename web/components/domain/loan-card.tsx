import Link from "next/link";
import { ArrowUpLeft, CalendarDays } from "lucide-react";
import { BookCover } from "@/components/common/book-cover";
import { JalaliDate } from "@/components/format/jalali-date";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/domain/status-badge";
import { loanStatusMeta } from "@/lib/status";
import type { LoanListItem } from "@/lib/types";

export function LoanCard({ loan }: { loan: LoanListItem }) {
  return (
    <Link
      href={`/loans/${loan.id}`}
      className="block rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <Card className="flex items-start gap-4 p-4 transition-colors hover:border-primary/40 hover:bg-surface-muted/40">
        <div className="w-14 shrink-0">
          <BookCover title={loan.book.title} src={loan.book.cover_url} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="type-body font-bold text-ink">{loan.book.title}</span>
            <StatusBadge meta={loanStatusMeta(loan)} />
          </div>
          <p className="type-body-sm text-ink-muted">
            <span className="text-ink-subtle">
              {loan.role === "owner" ? "امانت‌گیرنده" : "صاحب کتاب"}:
            </span>{" "}
            {loan.counterparty.display_name}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 type-caption text-ink-muted">
            {loan.due_date ? (
              <span className="inline-flex items-center gap-1">
                <CalendarDays aria-hidden className="size-3.5" />
                مهلت بازگشت: <JalaliDate value={loan.due_date} style="short" />
              </span>
            ) : null}
            {loan.next_action ? (
              <span className="font-medium text-primary-hover">{loan.next_action}</span>
            ) : null}
          </div>
        </div>
        <ArrowUpLeft aria-hidden className="mt-1 size-4 shrink-0 text-ink-subtle" />
      </Card>
    </Link>
  );
}
