import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  ChevronLeft,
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
    <Container className="flex flex-col gap-10 py-8 md:py-12">
      <header className="flex flex-col gap-5 border-b border-border pb-6 md:pb-8">
        <nav aria-label="مسیر صفحه">
          <ol className="flex flex-wrap items-center gap-1 type-caption text-ink-muted">
            <li>
              <Link href="/books" className="hover:text-ink">
                کتاب‌ها
              </Link>
            </li>
            <li aria-hidden>
              <ChevronLeft className="size-3.5 text-ink-subtle" />
            </li>
            <li>
              <span aria-current="page" className="text-ink">
                {book.title}
              </span>
            </li>
          </ol>
        </nav>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge meta={status.availability(book.availability)} />
            <StatusBadge meta={status.condition(book.condition)} />
            {book.category ? (
              <span className="type-caption text-ink-muted">
                {book.category.name_fa}
              </span>
            ) : null}
          </div>
          <h1 className="type-h1 max-w-4xl text-ink">{book.title}</h1>
          <p className="type-lead text-ink-muted">{book.author}</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 type-body-sm text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden className="size-4 text-ink-subtle" />
            {book.city.name_fa}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock aria-hidden className="size-4 text-ink-subtle" />
            مدت امانت: {durationLabel(book.duration_days)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Sparkles aria-hidden className="size-4 text-ink-subtle" />
            ثبت در <JalaliDate value={book.created_at} style="short" />
          </span>
        </div>

        {book.translator || book.publisher || book.isbn ? (
          <p className="type-caption text-ink-muted">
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
      </header>

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
        <div className="lg:sticky lg:top-24">
          <BookGallery title={book.title} images={book.images} />
        </div>

        <div className="flex flex-col gap-7">
          {book.description ? (
            <div className="flex flex-col gap-1.5">
              <h2 className="type-label text-ink">دربارهٔ این نسخه</h2>
              <p className="type-body whitespace-pre-line text-ink-muted">
                {book.description}
              </p>
            </div>
          ) : null}

          <div className="border-y border-border py-4">
            <div className="flex flex-wrap items-center gap-3">
              <Avatar
                name={book.owner_public.display_name}
                src={book.owner_public.avatar_url}
                size="lg"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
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
              <Link
                href={`/users/${book.owner_public.id}`}
                className="type-caption inline-flex items-center gap-1 font-medium text-primary-hover hover:text-ink"
              >
                پروفایل صاحب کتاب
                <ArrowLeft aria-hidden className="size-3.5" />
              </Link>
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

          <div className="border-t border-border pt-5">
            <h2 className="type-label inline-flex items-center gap-2 text-ink">
              <ShieldCheck aria-hidden className="size-4 text-primary" />
              شرایط امانت
            </h2>
            <ul className="mt-2.5 flex list-disc flex-col gap-1.5 ps-5 type-body-sm text-ink-muted">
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
        <section className="flex flex-col gap-6 border-t border-border pt-8 md:pt-10">
          <div className="flex flex-col gap-2">
            <p className="eyebrow">از همین قفسه</p>
            <h2 className="type-h2 text-ink">کتاب‌های مشابه</h2>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 sm:gap-x-6">
            {book.similar.map((similar) => (
              <Link
                key={similar.id}
                href={`/books/${similar.id}`}
                className="group flex min-w-0 flex-col gap-2.5"
              >
                <BookCover title={similar.title} src={similar.cover_url} />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="block truncate type-label text-ink group-hover:text-primary-hover">
                    {similar.title}
                  </span>
                  <span className="block truncate type-caption text-ink-subtle">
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
