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
      className="group flex flex-col gap-3 rounded-md border border-border bg-surface p-3 shadow-card transition-shadow hover:shadow-modal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <div className="relative">
        <BookCover title={book.title} src={book.cover_url} />
        <span className="absolute end-2 top-2">
          <StatusBadge meta={status.availability(book.availability)} />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1">
        <h3 className="type-body line-clamp-1 font-bold text-ink">{book.title}</h3>
        <p className="type-body-sm line-clamp-1 text-ink-muted">{book.author}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 type-caption text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <MapPin aria-hidden className="size-3.5" />
            {book.city.name_fa}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock3 aria-hidden className="size-3.5" />
            {durationLabel(book.duration_days)}
          </span>
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span className="type-caption text-ink-muted">
            {book.owner.display_name}
          </span>
          <Stars value={book.owner.avg_rating} showValue={book.owner.avg_rating !== null} />
        </div>
      </div>
    </Link>
  );
}
