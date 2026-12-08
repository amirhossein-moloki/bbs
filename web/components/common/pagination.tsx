import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatNumber, toPersianDigits } from "@/lib/format";

export interface PaginationProps {
  page: number;
  total: number;
  limit: number;
  hasNext: boolean;
  basePath: string;
  params?: Record<string, string | undefined>;
  className?: string;
}

function hrefFor(
  basePath: string,
  params: Record<string, string | undefined>,
  page: number,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value) search.set(key, value);
  }
  if (page > 1) search.set("page", String(page));
  const query = search.toString();
  return query ? `${basePath}?${query}` : basePath;
}

export function Pagination({
  page,
  total,
  limit,
  hasNext,
  basePath,
  params,
  className,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  if (totalPages <= 1) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);
  const pages: number[] = [];
  const first = Math.max(1, Math.min(page - 2, totalPages - 4));
  const last = Math.min(totalPages, first + 4);
  for (let p = first; p <= last; p += 1) pages.push(p);
  const itemClass =
    "inline-flex h-11 min-w-11 items-center justify-center rounded-sm border border-border bg-surface px-2 type-body-sm text-ink hover:bg-surface-muted";
  const activeClass = "border-primary bg-primary-soft text-primary-hover";

  return (
    <nav
      aria-label="صفحه‌بندی"
      className={cn(
        "flex flex-col items-center gap-3 sm:flex-row sm:justify-between",
        className,
      )}
    >
      <p className="type-caption text-ink-muted">
        {formatNumber(start)} تا {formatNumber(end)} از {formatNumber(total)} مورد
      </p>
      <div className="flex items-center gap-1">
        {page > 1 ? (
          <a
            href={hrefFor(basePath, params ?? {}, page - 1)}
            className={itemClass}
            aria-label="صفحهٔ قبل"
          >
            <ChevronRight aria-hidden className="size-4" />
          </a>
        ) : (
          <span aria-disabled className={cn(itemClass, "pointer-events-none opacity-50")}>
            <ChevronRight aria-hidden className="size-4" />
          </span>
        )}
        {pages.map((p) => (
          <a
            key={p}
            href={hrefFor(basePath, params ?? {}, p)}
            aria-current={p === page ? "page" : undefined}
            className={cn(itemClass, p === page && activeClass)}
          >
            {toPersianDigits(p)}
          </a>
        ))}
        {hasNext ? (
          <a
            href={hrefFor(basePath, params ?? {}, page + 1)}
            className={itemClass}
            aria-label="صفحهٔ بعد"
          >
            <ChevronLeft aria-hidden className="size-4" />
          </a>
        ) : (
          <span aria-disabled className={cn(itemClass, "pointer-events-none opacity-50")}>
            <ChevronLeft aria-hidden className="size-4" />
          </span>
        )}
      </div>
    </nav>
  );
}
