import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarClock,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Container } from "@/components/layout/container";
import { BookGallery } from "@/components/domain/book-gallery";
import { BookCover } from "@/components/common/book-cover";
import { FeeNotice, RefundPolicyNote } from "@/components/domain/fee-notice";
import { RequestLoanButton } from "@/components/domain/request-loan-button";
import { StatusBadge } from "@/components/domain/status-badge";
import { Stars } from "@/components/common/stars";
import { Avatar } from "@/components/ui/avatar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { LinkButton } from "@/components/common/link-button";
import { JalaliDate } from "@/components/format/jalali-date";
import { ServerApiError } from "@/lib/server/api";
import { getViewer } from "@/lib/server/auth";
import { formatNumber, toPersianDigits } from "@/lib/format";
import { durationLabel, status } from "@/lib/status";
import { getBookDetail, getPublicSettings } from "@/lib/server/data";

async function loadBook(id: string) {
  const viewer = await getViewer();
  try {
    const book = await getBookDetail(id);
    return { book, viewer };
  } catch (error) {
    if (error instanceof ServerApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const book = await getBookDetail(id);
    return {
      title: `${book.title} — ${book.author}`,
      description: `امانت کتاب «${book.title}» نوشتهٔ ${book.author} در ${book.city.name_fa}.`,
    };
  } catch {
    return { title: "کتاب" };
  }
}

export default async function BookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { book, viewer } = await loadBook(id);
  const settings = await getPublicSettings();
  const isOwner = book.is_owner;
  const pending = book.my_pending_request;
  const canRequest =
    Boolean(viewer) &&
    viewer?.status === "active" &&
    !isOwner &&
    book.availability === "available" &&
    !pending;

  return (
    <Container className="flex flex-col gap-8 py-8 md:py-12">
      <nav aria-label="مسیر صفحه" className="type-caption text-ink-muted">
        <Link href="/books" className="hover:text-ink">
          کتاب‌ها
        </Link>
        <span aria-hidden> / </span>
        <span className="text-ink">{book.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <BookGallery title={book.title} images={book.images} />

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge meta={status.availability(book.availability)} />
              <StatusBadge meta={status.condition(book.condition)} />
              {book.category ? (
                <span className="rounded-pill bg-surface-muted px-2.5 py-0.5 type-caption text-ink-muted">
                  {book.category.name_fa}
                </span>
              ) : null}
            </div>
            <h1 className="type-h1 text-ink">{book.title}</h1>
            <p className="type-lead text-ink-muted">{book.author}</p>
            {book.translator || book.publisher || book.isbn ? (
              <p className="type-body-sm text-ink-muted">
                {book.translator ? <span>ترجمهٔ {book.translator}</span> : null}
                {book.translator && book.publisher ? (
                  <span aria-hidden className="mx-2">
                    ·
                  </span>
                ) : null}
                {book.publisher ? <span>ناشر: {book.publisher}</span> : null}
                {book.isbn ? (
                  <>
                    <span aria-hidden className="mx-2">
                      ·
                    </span>
                    <span dir="ltr">شابک: {book.isbn}</span>
                  </>
                ) : null}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 type-body-sm text-ink-muted">
              <span className="inline-flex items-center gap-1">
                <MapPin aria-hidden className="size-4" />
                {book.city.name_fa}
              </span>
              <span className="inline-flex items-center gap-1">
                <CalendarClock aria-hidden className="size-4" />
                مدت امانت: {durationLabel(book.duration_days)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Sparkles aria-hidden className="size-4" />
                ثبت در <JalaliDate value={book.created_at} style="short" />
              </span>
            </div>
          </div>

          {book.description ? (
            <div className="flex flex-col gap-1.5">
              <h2 className="type-h3 text-ink">دربارهٔ این نسخه</h2>
              <p className="type-body whitespace-pre-line text-ink-muted">
                {book.description}
              </p>
            </div>
          ) : null}

          <div className="rounded-md border border-border bg-surface p-4">
            <div className="flex items-center gap-3">
              <Avatar
                name={book.owner_public.display_name}
                src={book.owner_public.avatar_url}
                size="lg"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <Link
                  href={`/users/${book.owner_public.id}`}
                  className="type-body font-bold text-ink hover:underline"
                >
                  {book.owner_public.display_name}
                </Link>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 type-caption text-ink-muted">
                  <Stars
                    value={book.owner_public.stats.avg_rating}
                    count={book.owner_public.stats.rating_count}
                  />
                  <span>
                    {formatNumber(book.owner_public.stats.completed_loans)} امانت
                    تکمیل‌شده
                  </span>
                  <span>
                    عضو از{" "}
                    <JalaliDate value={book.owner_public.joined_at} style="short" />
                  </span>
                </div>
              </div>
            </div>
          </div>

          {isOwner ? (
            <Alert tone="info" title="این کتاب متعلق به خود شماست">
              برای مدیریت وضعیت، تصاویر و درخواست‌های این کتاب به صفحهٔ مدیریت
              آن بروید.
            </Alert>
          ) : pending ? (
            <Alert tone="info" title="درخواست شما ثبت شده و در انتظار پاسخ است">
              می‌توانید وضعیت درخواست و گفت‌وگو با صاحب کتاب را در صفحهٔ درخواست
              ببینید.
            </Alert>
          ) : book.availability !== "available" ? (
            <Alert tone="warning" title="این کتاب در حال حاضر قابل امانت نیست">
              ممکن است در امانت باشد یا امانت‌دهی آن موقتاً متوقف شده باشد. می‌توانید
              کتاب‌های مشابه را ببینید.
            </Alert>
          ) : !viewer ? (
            <Alert tone="info" title="برای درخواست امانت وارد شوید">
              ورود با شمارهٔ موبایل و کد پیامکی انجام می‌شود. شمارهٔ شما عمومی
              نمایش داده نمی‌شود.
            </Alert>
          ) : viewer.status === "pending_profile" ? (
            <Alert tone="warning" title="ابتدا پروفایل خود را کامل کنید">
              برای ثبت درخواست، نام نمایشی و شهر شما لازم است.
            </Alert>
          ) : null}

          <FeeNotice amountIrr={settings.participation_amount_irr} />

          <div className="flex flex-col gap-2">
            {isOwner ? (
              <LinkButton href={`/books/${book.id}/detail-owner`} size="lg">
                مدیریت این کتاب
              </LinkButton>
            ) : pending ? (
              <LinkButton href={`/requests/${pending.id}`} size="lg">
                مشاهدهٔ درخواست من
              </LinkButton>
            ) : !viewer ? (
              <LinkButton href={`/auth?next=/books/${book.id}`} size="lg">
                ورود برای درخواست امانت
              </LinkButton>
            ) : viewer.status === "pending_profile" ? (
              <LinkButton href="/onboarding" size="lg">
                تکمیل پروفایل
              </LinkButton>
            ) : canRequest ? (
              <RequestLoanButton
                bookId={book.id}
                feeIrr={settings.participation_amount_irr}
                durationDays={book.duration_days}
              />
            ) : (
              <Button size="lg" disabled>
                در حال حاضر قابل امانت نیست
              </Button>
            )}
            <RefundPolicyNote />
          </div>

          <div className="rounded-md border border-border bg-surface-muted p-4">
            <p className="type-label flex items-center gap-2 text-ink">
              <ShieldCheck aria-hidden className="size-4 text-success" />
              شرایط امانت
            </p>
            <ul className="mt-2 flex list-disc flex-col gap-1 ps-5 type-body-sm text-ink-muted">
              <li>تحویل و بازگشت حضوری و با کد شش‌رقمی ثبت می‌شود.</li>
              <li>
                مدت امانت {toPersianDigits(book.duration_days)} روز است و یک‌بار
                تمدید ۱۵ روزه با تأیید صاحب کتاب ممکن است.
              </li>
              <li>هزینهٔ مشارکت پس از تحویل کتاب بازگشت‌پذیر نیست.</li>
              <li>شمارهٔ تماس صاحب کتاب عمومی نیست.</li>
            </ul>
          </div>
        </div>
      </div>

      {book.similar.length > 0 ? (
        <section className="flex flex-col gap-4 border-t border-border pt-8">
          <h2 className="type-h2 text-ink">کتاب‌های مشابه</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {book.similar.map((similar) => (
              <Link
                key={similar.id}
                href={`/books/${similar.id}`}
                className="flex items-center gap-3 rounded-md border border-border bg-surface p-3 transition-shadow hover:shadow-modal"
              >
                <span className="w-12 shrink-0">
                  <BookCover title={similar.title} src={similar.cover_url} />
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="type-body-sm line-clamp-1 font-medium text-ink">
                    {similar.title}
                  </span>
                  <span className="type-caption line-clamp-1 text-ink-muted">
                    {similar.author}
                  </span>
                  <StatusBadge meta={status.availability(similar.availability)} />
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </Container>
  );
}
