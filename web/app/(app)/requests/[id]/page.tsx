import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessagesSquare } from "lucide-react";
import { Container } from "@/components/layout/container";
import { BookCover } from "@/components/common/book-cover";
import { Stars } from "@/components/common/stars";
import { StatusBadge } from "@/components/domain/status-badge";
import { RequestActions } from "@/components/domain/request-actions";
import { Avatar } from "@/components/ui/avatar";
import { LinkButton } from "@/components/common/link-button";
import { ServerApiError } from "@/lib/server/api";
import { requireViewer } from "@/lib/server/auth";
import { formatJalaliDateTime, formatRelativeTime } from "@/lib/format";
import { status } from "@/lib/status";
import { getRequestDetail } from "@/lib/server/data";

export const metadata: Metadata = { title: "جزئیات درخواست" };
export const dynamic = "force-dynamic";

export default async function RequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireViewer();
  let request;
  try {
    request = await getRequestDetail(id);
  } catch (error) {
    if (error instanceof ServerApiError && (error.status === 404 || error.status === 403)) {
      notFound();
    }
    throw error;
  }
  const incoming = request.role === "owner";

  return (
    <Container size="reading">
      <nav aria-label="مسیر صفحه" className="type-caption text-ink-muted">
        <Link href="/requests" className="hover:text-ink">
          درخواست‌ها
        </Link>
        <span aria-hidden> / </span>
        <span className="text-ink">{request.book.title}</span>
      </nav>

      <div className="mt-4 flex flex-col gap-8">
        <section className="flex flex-col gap-5 border-b border-border pb-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-4">
              <Link
                href={`/books/${request.book.id}`}
                className="w-20 shrink-0"
                aria-label="صفحهٔ کتاب"
              >
                <BookCover title={request.book.title} src={request.book.cover_url} />
              </Link>
              <div className="flex min-w-0 flex-col gap-1">
                <h1 className="type-h2 text-ink">{request.book.title}</h1>
                <p className="type-body-sm text-ink-muted">{request.book.author}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <StatusBadge meta={status.request(request.status)} />
                  <span className="type-caption text-ink-muted">
                    {incoming ? "درخواست دریافتی" : "درخواست ارسالی"}
                  </span>
                </div>
              </div>
            </div>
            {request.loan_id ? (
              <LinkButton href={`/loans/${request.loan_id}`} size="sm">
                مشاهدهٔ امانت
              </LinkButton>
            ) : null}
          </div>

          <div className="flex items-center gap-3 border-y border-border py-3">
            <Avatar
              name={request.counterparty.display_name}
              src={request.counterparty.avatar_url}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <Link
                href={`/users/${request.counterparty.id}`}
                className="type-body font-medium text-ink hover:underline"
              >
                {request.counterparty.display_name}
              </Link>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 type-caption text-ink-muted">
                <Stars
                  value={request.counterparty_stats.avg_rating}
                  count={request.counterparty_stats.rating_count}
                />
                <span>
                  {request.counterparty_stats.completed_loans.toLocaleString("fa-IR")} امانت
                  تکمیل‌شده
                </span>
                <span>{request.counterparty.city.name_fa}</span>
              </div>
            </div>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="type-caption text-ink-muted">تاریخ ثبت درخواست</dt>
              <dd className="type-body-sm text-ink">
                {formatJalaliDateTime(request.created_at)}
              </dd>
            </div>
            <div>
              <dt className="type-caption text-ink-muted">مهلت پاسخ</dt>
              <dd className="type-body-sm text-ink">
                {request.status === "pending"
                  ? `${formatJalaliDateTime(request.expires_at)} (${formatRelativeTime(request.expires_at)})`
                  : formatJalaliDateTime(request.expires_at)}
              </dd>
            </div>
          </dl>

          {request.status === "pending" ? (
            <p className="type-body-sm border-s-2 border-info bg-info-soft/60 px-4 py-3 text-ink">
              {incoming
                ? "با پذیرش درخواست، سایر درخواست‌های در انتظار این کتاب به‌صورت خودکار رد می‌شوند. پس از پذیرش، امانت‌گیرنده ۲۴ ساعت برای پرداخت هزینهٔ مشارکت فرصت دارد."
                : "درخواست شما در انتظار پاسخ صاحب کتاب است. می‌توانید تا قبل از پاسخ، درخواست را لغو کنید."}
            </p>
          ) : request.status === "accepted" && request.loan_id ? (
            <p className="type-body-sm border-s-2 border-success bg-success-soft/60 px-4 py-3 text-ink">
              این درخواست پذیرفته شده است. برای ادامهٔ فرایند (پرداخت، تحویل و
              بازگشت) به صفحهٔ امانت بروید.
            </p>
          ) : (
            <p className="type-body-sm border-s-2 border-border-strong bg-surface-muted px-4 py-3 text-ink-muted">
              {request.status === "expired"
                ? "مهلت پاسخ به این درخواست به پایان رسیده است."
                : request.status === "rejected"
                  ? "این درخواست رد شده است."
                  : "این درخواست لغو شده است."}
            </p>
          )}

          <RequestActions
            requestId={request.id}
            role={request.role}
            status={request.status}
            conversationId={request.conversation_id}
            loanId={request.loan_id}
            canAccept={request.can_accept}
            canReject={request.can_reject}
            canCancel={request.can_cancel}
            hideDetailLink
          />
        </section>

        <section className="flex flex-col gap-2 border-t border-border pt-5">
          <h2 className="type-label flex items-center gap-2 text-ink">
            <MessagesSquare aria-hidden className="size-4 text-primary" />
            گفت‌وگو
          </h2>
          <p className="type-body-sm text-ink-muted">
            برای هماهنگی تحویل و دریافت کتاب می‌توانید با طرف مقابل پیام رد و
            بدل کنید. شمارهٔ تماس به‌صورت عمومی نمایش داده نمی‌شود.
          </p>
          <div className="pt-1">
            <LinkButton
              href={`/chats/${request.conversation_id}`}
              size="sm"
              variant="secondary"
            >
              <MessagesSquare aria-hidden className="size-4" />
              رفتن به گفت‌وگو
            </LinkButton>
          </div>
        </section>
      </div>
    </Container>
  );
}
