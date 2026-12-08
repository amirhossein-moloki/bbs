import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarClock, MapPin, Pencil, Plus } from "lucide-react";
import { Container } from "@/components/layout/container";
import { BookGallery } from "@/components/domain/book-gallery";
import { FeeNotice } from "@/components/domain/fee-notice";
import { RequestCard } from "@/components/domain/request-card";
import { StatusBadge } from "@/components/domain/status-badge";
import { MyBookActions } from "@/components/domain/my-book-actions";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/common/link-button";
import { JalaliDate } from "@/components/format/jalali-date";
import { ServerApiError } from "@/lib/server/api";
import { requireViewer } from "@/lib/server/auth";
import { formatNumber } from "@/lib/format";
import { durationLabel, status } from "@/lib/status";
import { getBookDetail, getPublicSettings, listRequests } from "@/lib/server/data";

export const metadata: Metadata = { title: "مدیریت کتاب" };
export const dynamic = "force-dynamic";

export default async function OwnerBookPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireViewer();
  let book;
  try {
    book = await getBookDetail(id);
  } catch (error) {
    if (error instanceof ServerApiError && error.status === 404) notFound();
    throw error;
  }
  if (!book.is_owner) redirect(`/books/${book.id}`);

  const incoming = await listRequests({ direction: "incoming", limit: 100 });
  const pending = incoming.data.filter(
    (request) => request.book.id === book.id && request.status === "pending",
  );
  const settings = await getPublicSettings();
  const locked = Boolean(book.active_loan_id);

  return (
    <Container className="flex flex-col gap-8 py-8 md:py-12">
      <nav aria-label="مسیر صفحه" className="type-caption text-ink-muted">
        <Link href="/my-books" className="hover:text-ink">
          کتاب‌های من
        </Link>
        <span aria-hidden> / </span>
        <span className="text-ink">{book.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <BookGallery title={book.title} images={book.images} />

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge meta={status.book(book.status)} />
              <StatusBadge meta={status.availability(book.availability)} />
              <StatusBadge meta={status.condition(book.condition)} />
            </div>
            <h1 className="type-h1 text-ink">{book.title}</h1>
            <p className="type-lead text-ink-muted">{book.author}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 type-body-sm text-ink-muted">
              <span className="inline-flex items-center gap-1">
                <MapPin aria-hidden className="size-4" />
                {book.city.name_fa}
              </span>
              <span className="inline-flex items-center gap-1">
                <CalendarClock aria-hidden className="size-4" />
                مدت امانت: {durationLabel(book.duration_days)}
              </span>
              <span>
                ثبت در <JalaliDate value={book.created_at} style="short" />
              </span>
            </div>
          </div>

          {book.status === "hidden" ? (
            <Alert tone="danger" title="این کتاب توسط مدیر پنهان شده است">
              تا رفع مشکل، کتاب در نتایج جست‌وجو نمایش داده نمی‌شود و ویرایش آن
              ممکن نیست.
            </Alert>
          ) : null}

          <section
            aria-labelledby="owner-panel"
            className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="owner-panel" className="type-h3 text-ink">
                مدیریت کتاب
              </h2>
              <MyBookActions book={book} />
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-sm bg-surface-muted p-3">
                <dt className="type-caption text-ink-muted">درخواست‌های در انتظار</dt>
                <dd className="type-h3 text-ink">{formatNumber(pending.length)}</dd>
              </div>
              <div className="rounded-sm bg-surface-muted p-3">
                <dt className="type-caption text-ink-muted">وضعیت امانت</dt>
                <dd className="type-body-sm mt-1 text-ink">
                  {book.active_loan_id ? (
                    <Link
                      href={`/loans/${book.active_loan_id}`}
                      className="text-primary-hover hover:underline"
                    >
                      مشاهدهٔ امانت فعال
                    </Link>
                  ) : (
                    "امانت فعالی ندارد"
                  )}
                </dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-2">
              {locked || book.status === "hidden" ? (
                <span
                  className="type-body-sm inline-flex items-center gap-1 rounded-sm bg-surface-muted px-3 py-2 text-ink-subtle"
                  title={
                    locked
                      ? "تا پایان امانت فعال، ویرایش ممکن نیست."
                      : "کتاب پنهان‌شده قابل ویرایش نیست."
                  }
                >
                  <Pencil aria-hidden className="size-4" />
                  ویرایش غیرفعال
                </span>
              ) : (
                <LinkButton href={`/books/${book.id}/edit`} size="sm">
                  <Pencil aria-hidden className="size-4" />
                  ویرایش مشخصات
                </LinkButton>
              )}
              <LinkButton href={`/books/${book.id}`} size="sm" variant="secondary">
                مشاهدهٔ صفحهٔ عمومی
              </LinkButton>
              <LinkButton href="/requests" size="sm" variant="ghost">
                همهٔ درخواست‌ها
              </LinkButton>
            </div>
          </section>

          {pending.length > 0 ? (
            <section aria-labelledby="pending-requests" className="flex flex-col gap-3">
              <h2 id="pending-requests" className="type-h3 text-ink">
                درخواست‌های در انتظار پاسخ
              </h2>
              <ul className="flex flex-col gap-2">
                {pending.map((request) => (
                  <li key={request.id}>
                    <RequestCard request={request} canAccept canReject />
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <div className="rounded-md border border-dashed border-border p-4">
              <p className="type-body-sm text-ink">درخواست در انتظاری برای این کتاب نیست.</p>
              <p className="type-caption mt-1 text-ink-muted">
                با انتشار کتاب، امانت‌گیرندگان می‌توانند درخواست ثبت کنند.
              </p>
              {book.status === "paused" ? (
                <LinkButton href="/my-books?tab=paused" size="sm" className="mt-3">
                  <Plus aria-hidden className="size-4" />
                  ادامهٔ انتشار از کتاب‌های من
                </LinkButton>
              ) : null}
            </div>
          )}

          {book.description ? (
            <div className="flex flex-col gap-1.5">
              <h2 className="type-h3 text-ink">توضیحات</h2>
              <p className="type-body whitespace-pre-line text-ink-muted">
                {book.description}
              </p>
            </div>
          ) : null}

          <FeeNotice amountIrr={settings.participation_amount_irr} />
        </div>
      </div>
    </Container>
  );
}
