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
        <>
          <span
            aria-hidden
            className="absolute inset-y-0 start-0 w-1.5 bg-primary/85"
          />
          <div className="flex size-full flex-col items-center justify-center gap-3 px-4 ps-5 text-center">
            <span aria-hidden className="h-px w-8 bg-border-strong" />
            <span className="type-body line-clamp-4 font-bold leading-7 text-ink">
              {title}
            </span>
            <BookOpen aria-hidden className="size-5 text-ink-subtle" />
          </div>
        </>
      )}
    </div>
  );
}
