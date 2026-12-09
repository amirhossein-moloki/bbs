import type { Metadata } from "next";
import Link from "next/link";
import { LibraryBig, Plus } from "lucide-react";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { BookCover } from "@/components/common/book-cover";
import { LinkButton } from "@/components/common/link-button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/domain/status-badge";
import { MyBookActions } from "@/components/domain/my-book-actions";
import { ButtonLink } from "@/components/ui/icon-button";
import { requireViewer } from "@/lib/server/auth";
import { listMyBooks } from "@/lib/server/data";
import { status } from "@/lib/status";
import { cn } from "@/lib/cn";
import type { BookStatus } from "@/lib/types";

export const metadata: Metadata = { title: "کتاب‌های من" };
export const dynamic = "force-dynamic";

const TABS: { key: BookStatus | "active"; label: string }[] = [
  { key: "active", label: "فعال" },
  { key: "paused", label: "متوقف" },
  { key: "hidden", label: "پنهان" },
  { key: "removed", label: "حذف‌شده" },
];

export default async function MyBooksPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  await requireViewer();
  const activeTab = TABS.some((t) => t.key === tab) ? (tab as BookStatus) : "active";
  const page = await listMyBooks(activeTab, 100);

  return (
    <Container>
      <PageHeader
        eyebrow="قفسهٔ من"
        title="کتاب‌های من"
        description="کتاب‌هایی که برای امانت ثبت کرده‌اید را اینجا مدیریت کنید."
        actions={
          <ButtonLink href="/books/new" size="sm">
            <Plus aria-hidden className="size-4" />
            ثبت کتاب
          </ButtonLink>
        }
      />

      <div
        role="tablist"
        aria-label="وضعیت کتاب‌ها"
        className="mt-6 mb-2 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border"
      >
        {TABS.map((item) => {
          const active = item.key === activeTab;
          return (
            <Link
              key={item.key}
              role="tab"
              aria-selected={active}
              href={item.key === "active" ? "/my-books" : `/my-books?tab=${item.key}`}
              className={cn(
                "type-body-sm -mb-px shrink-0 border-b-2 px-4 py-2.5",
                active
                  ? "border-primary font-medium text-primary-hover"
                  : "border-transparent text-ink-muted hover:text-ink",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      {page.data.length === 0 ? (
        <EmptyState
          icon={LibraryBig}
          title={
            activeTab === "active"
              ? "هنوز کتابی ثبت نکرده‌اید"
              : "کتابی در این وضعیت وجود ندارد"
          }
          hint={
            activeTab === "active"
              ? "با ثبت کتاب، آن را برای امانت به دیگران پیشنهاد دهید."
              : undefined
          }
          action={
            activeTab === "active" ? (
              <LinkButton href="/books/new" size="sm">
                ثبت اولین کتاب
              </LinkButton>
            ) : undefined
          }
        />
      ) : (
        <ul className="flex flex-col divide-y divide-border border-b border-border">
          {page.data.map((book) => (
            <li
              key={book.id}
              className="flex flex-wrap items-center gap-4 py-4"
            >
              <div className="w-14 shrink-0">
                <BookCover title={book.title} src={book.cover_url} />
              </div>
              <div className="min-w-0 grow">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/books/${book.id}/detail-owner`}
                    className="type-body font-bold text-ink hover:underline"
                  >
                    {book.title}
                  </Link>
                  <StatusBadge meta={status.availability(book.availability)} />
                </div>
                <p className="type-body-sm text-ink-muted">{book.author}</p>
                <p className="type-caption mt-1 text-ink-subtle">
                  {book.city.name_fa} · {book.duration_days.toLocaleString("fa-IR")} روز ·{" "}
                  {book.condition === "new"
                    ? "نو"
                    : book.condition === "good"
                      ? "در وضعیت خوب"
                      : book.condition === "fair"
                        ? "قابل قبول"
                        : "آسیب‌دیده"}
                </p>
              </div>
              <MyBookActions book={book} />
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
