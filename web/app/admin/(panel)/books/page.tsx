import type { Metadata } from "next";
import Link from "next/link";
import { AdminBookVisibilityAction } from "@/components/admin/admin-book-visibility-action";
import { Pagination } from "@/components/common/pagination";
import { StatusBadge } from "@/components/domain/status-badge";
import { JalaliDate } from "@/components/format/jalali-date";
import { requireAdmin } from "@/lib/server/auth";
import { listAdminBooks } from "@/server/mock/admin";
import { status } from "@/lib/status";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "کتاب‌ها" };
export const dynamic = "force-dynamic";

const STATUSES = [
  { value: "all", label: "همه" },
  { value: "active", label: "منتشرشده" },
  { value: "paused", label: "متوقف توسط صاحب" },
  { value: "hidden", label: "پنهان‌شده توسط مدیر" },
  { value: "removed", label: "حذف‌شده" },
];

export default async function AdminBooksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; owner_id?: string; page?: string }>;
}) {
  const admin = await requireAdmin("books");
  const params = await searchParams;
  const q = params.q ?? "";
  const statusFilter = STATUSES.some((s) => s.value === params.status)
    ? params.status!
    : "all";
  const ownerId = params.owner_id ?? "";
  const page = Number(params.page) > 0 ? Number(params.page) : 1;
  const result = listAdminBooks(admin, {
    q,
    status: statusFilter,
    owner_id: ownerId || undefined,
    page,
    limit: 20,
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <p className="eyebrow">فهرست</p>
          <h1 className="type-h2 text-ink">کتاب‌ها</h1>
        </div>
        <p className="type-caption text-ink-muted">
          {formatNumber(result.meta.total)} نسخه
        </p>
      </div>

      <form
        method="get"
        className="flex flex-wrap items-end gap-3 border-y border-border py-4"
        aria-label="جست‌وجوی کتاب‌ها"
      >
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">جست‌وجو (عنوان یا نویسنده)</span>
          <input
            name="q"
            defaultValue={q}
            className="type-body-sm h-11 w-full rounded-sm border border-border bg-surface px-3 text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus sm:w-64"
            placeholder="مثلاً بوف کور"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="type-caption text-ink-muted">وضعیت</span>
          <select
            name="status"
            defaultValue={statusFilter}
            className="type-body-sm h-11 rounded-sm border border-border bg-surface ps-3 pe-7 text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
          >
            {STATUSES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        {ownerId ? <input type="hidden" name="owner_id" value={ownerId} /> : null}
        <button
          type="submit"
          className="type-body-sm h-11 rounded-sm bg-primary px-4 text-on-primary hover:bg-primary-hover"
        >
          اعمال
        </button>
        {q || statusFilter !== "all" || ownerId ? (
          <Link href="/admin/books" className="type-body-sm pb-3.5 text-ink-muted hover:text-ink">
            پاک‌کردن
          </Link>
        ) : null}
      </form>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[660px] border-collapse">
          <thead>
            <tr className="border-b border-border-strong">
              {["کتاب", "صاحب", "شهر", "وضعیت نسخه", "ثبت", "وضعیت", "اقدام"].map((head) => (
                <th key={head} scope="col" className="type-caption px-3 py-2.5 text-start font-medium text-ink-muted">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.data.length === 0 ? (
              <tr>
                <td colSpan={7} className="type-body-sm px-3 py-10 text-center text-ink-muted">
                  کتابی با این فیلتر یافت نشد.
                </td>
              </tr>
            ) : (
              result.data.map((book) => (
                <tr key={book.id} className="border-b border-border hover:bg-surface-muted/60">
                  <td className="px-3 py-3">
                    <Link href={`/admin/books/${book.id}`} className="type-body-sm font-medium text-ink hover:underline">
                      {book.title}
                    </Link>
                    <p className="type-caption text-ink-muted">{book.author}</p>
                  </td>
                  <td className="px-3 py-3">
                    <Link href={`/admin/users/${book.owner_id}`} className="type-body-sm text-ink hover:underline">
                      {book.owner_name}
                    </Link>
                  </td>
                  <td className="type-body-sm px-3 py-3 text-ink">{book.city.name_fa}</td>
                  <td className="px-3 py-3">
                    <StatusBadge meta={status.condition(book.condition)} />
                  </td>
                  <td className="type-caption px-3 py-3 text-ink-muted">
                    <JalaliDate value={book.created_at} style="short" />
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge meta={status.book(book.status)} />
                  </td>
                  <td className="px-3 py-3">
                    {book.status === "removed" ? (
                      <span className="type-caption text-ink-subtle">—</span>
                    ) : (
                      <AdminBookVisibilityAction
                        bookId={book.id}
                        hidden={book.status === "hidden"}
                        title={book.title}
                        size="sm"
                        variant="secondary"
                      />
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={result.meta.page}
        total={result.meta.total}
        limit={result.meta.limit}
        hasNext={result.meta.has_next}
        basePath="/admin/books"
        params={{
          q: q || undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          owner_id: ownerId || undefined,
        }}
      />
    </div>
  );
}
