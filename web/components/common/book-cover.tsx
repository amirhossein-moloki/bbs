import { BookOpen } from "lucide-react";
import { cn } from "@/lib/cn";

export interface BookCoverProps {
  title: string;
  src?: string | null;
  className?: string;
  priority?: boolean;
}

export function BookCover({ title, src, className }: BookCoverProps) {
  return (
    <div
      className={cn(
        "relative aspect-[2/3] w-full overflow-hidden rounded-sm border border-border bg-surface-muted",
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- covers can be arbitrary storage URLs or inline placeholders
        <img
          src={src}
          alt={`جلد کتاب ${title}`}
          className="size-full object-cover"
        />
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-2 p-3 text-center text-ink-subtle">
          <BookOpen aria-hidden className="size-8" />
          <span className="type-caption line-clamp-3">{title}</span>
        </div>
      )}
    </div>
  );
}
