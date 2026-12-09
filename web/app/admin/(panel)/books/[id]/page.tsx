import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { AdminBookVisibilityAction } from "@/components/admin/admin-book-visibility-action";
import { BookCover } from "@/components/common/book-cover";
import { BookGallery } from "@/components/domain/book-gallery";
import { StatusBadge } from "@/components/domain/status-badge";
import { JalaliDate } from "@/components/format/jalali-date";
import { Money } from "@/components/format/money";
import { Alert } from "@/components/ui/alert";
import { AppError } from "@/lib/errors";
import { requireAdmin } from "@/lib/server/auth";
import { getAdminBook } from "@/server/mock/admin";
import { status } from "@/lib/status";
import { toPersianDigits } from "@/lib/format";

export const metadata: Metadata = { title: "جزئیات کتاب" };
export const dynamic = "force-dynamic";

function maskPhone(phone: string): string {
  if (phone.length < 8) return "—";
  return `${phone.slice(0, 4)}***${phone.slice(-4)}`;
}

export default async function AdminBookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin("books");
  const { id } = await params;
  let book;
  try {
    book = getAdminBook(admin, id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
  const hidden = book.status === "hidden";
  const removed = book.status === "removed";

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/books" className="type-body-sm inline-flex items-center gap-1 text-ink-muted hover:text-ink">
        <ArrowRight aria-hidden className="size-4" />
        بازگشت به فهرست کتاب‌ها
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="w-16 shrink-0">
            <BookCover title={book.title} src={book.cover_url} />
          </span>
          <div className="flex flex-col gap-1">
            <p className="eyebrow">نسخهٔ کتاب</p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="type-h1 text-ink">{book.title}</h1>
              <StatusBadge meta={status.book(book.status)} />
            </div>
            <p className="type-body-sm text-ink-muted">{book.author}</p>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge meta={status.availability(book.availability)} />
              <StatusBadge meta={status.condition(book.condition)} />
              {book.category ? (
                <span className="rounded-pill bg-surface-muted px-2.5 py-0.5 type-caption text-ink-muted">
                  {book.category.name_fa}
                </span>
              ) : null}
            </div>
          </div>
        </div>
        {removed ? null : (
          <AdminBookVisibilityAction
            bookId={book.id}
            hidden={hidden}
            title={book.title}
          />
        )}
      </div>

      {hidden ? (
        <Alert tone="warning" title="این کتاب از فهرست عمومی پنهان شده است">
          صاحب کتاب پیام پنهان‌سازی را دریافت کرده است. امانت‌های در جریان متأثر نمی‌شوند.
        </Alert>
      ) : null}
      {removed ? (
        <Alert tone="info" title="این کتاب توسط صاحب آن حذف شده است">
          نسخهٔ حذف‌شده قابل بازگردانی از پنل مدیریت نیست.
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="flex flex-col gap-4">
          {book.images.length > 0 ? (
            <BookGallery title={book.title} images={book.images} />
          ) : (
            <div className="border-y border-border bg-surface-muted p-6 text-center">
              <p className="type-body-sm text-ink-muted">تصویری برای این کتاب ثبت نشده است.</p>
            </div>
          )}
          {book.description ? (
            <div className="flex flex-col gap-1">
              <h2 className="type-label text-ink">توضیحات</h2>
              <p className="type-body whitespace-pre-line text-ink-muted">{book.description}</p>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 border-y border-border py-4">
          <h2 className="type-label text-ink">اطلاعات</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 type-body-sm">
            <dt className="text-ink-muted">شناسهٔ کتاب</dt>
            <dd className="text-ink" dir="ltr">
              {book.id}
            </dd>
            <dt className="text-ink-muted">شهر</dt>
            <dd className="text-ink">{book.city.name_fa}</dd>
            <dt className="text-ink-muted">مدت امانت</dt>
            <dd className="text-ink">{toPersianDigits(book.duration_days)} روز</dd>
            <dt className="text-ink-muted">ثبت</dt>
            <dd className="text-ink">
              <JalaliDate value={book.created_at} style="long" />
            </dd>
            <dt className="text-ink-muted">ارزش تخمینی</dt>
            <dd className="text-ink">
              {book.estimated_value_irr != null ? (
                <Money irr={book.estimated_value_irr} />
              ) : (
                "ثبت نشده"
              )}
            </dd>
          </dl>

          <div className="border-t border-border pt-3">
            <p className="type-caption text-ink-muted">صاحب کتاب</p>
            <Link
              href={`/admin/users/${book.owner_public.id}`}
              className="type-body font-medium text-ink hover:underline"
            >
              {book.owner_public.display_name}
            </Link>
            <p className="type-body-sm mt-1 text-ink" dir="ltr">
              {maskPhone(book.owner_phone)}
            </p>
            <p className="type-caption mt-1 text-ink-muted">
              شماره به‌صورت پوشیده نمایش داده می‌شود؛ افشای کامل نیازمند مجوز و ثبت در گزارش ممیزی است.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-border pt-3">
            <Link
              href={`/books/${book.id}`}
              className="type-body-sm text-primary-hover underline underline-offset-4 hover:text-ink"
            >
              نمای عمومی
            </Link>
            {book.active_loan_id ? (
              <Link
                href={`/admin/loans/${book.active_loan_id}`}
                className="type-body-sm text-primary-hover underline underline-offset-4 hover:text-ink"
              >
                امانت در جریان
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
