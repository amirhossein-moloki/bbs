import Link from "next/link";
import { Clock3, MapPin } from "lucide-react";
import { BookCover } from "@/components/common/book-cover";
import { Stars } from "@/components/common/stars";
import { StatusBadge } from "@/components/domain/status-badge";
import { durationLabel, status } from "@/lib/status";
import type { BookCardItem } from "@/lib/types";

export function BookCard({ book }: { book: BookCardItem }) {
  return (
    <Link
      href={`/books/${book.id}`}
      className="group flex flex-col gap-3.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
    >
      <div className="relative overflow-hidden rounded-md bg-surface-muted shadow-card transition-[transform,box-shadow] duration-300 group-hover:-translate-y-1 group-hover:shadow-lift">
        <BookCover
          title={book.title}
          src={book.cover_url}
          className="rounded-none border-0"
        />
        <span className="absolute end-2.5 top-2.5">
          <StatusBadge
            meta={status.availability(book.availability)}
            className="bg-surface/95 shadow-card backdrop-blur-sm"
          />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 px-0.5">
        <h3 className="type-body line-clamp-2 font-bold leading-7 text-ink group-hover:text-primary-hover">
          {book.title}
        </h3>
        <p className="type-caption line-clamp-1 text-ink-subtle">{book.author}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 type-caption text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <MapPin aria-hidden className="size-3.5" />
            {book.city.name_fa}
          </span>
          <span aria-hidden className="text-border-strong">
            ·
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock3 aria-hidden className="size-3.5" />
            {durationLabel(book.duration_days)}
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 border-t border-border pt-2">
          <span className="type-caption truncate text-ink-muted">
            {book.owner.display_name}
          </span>
          <Stars
            value={book.owner.avg_rating}
            showValue={book.owner.avg_rating !== null}
          />
        </div>
      </div>
    </Link>
  );
}
