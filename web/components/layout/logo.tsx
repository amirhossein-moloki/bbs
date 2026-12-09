import Link from "next/link";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";

export function Logo({
  className,
  showTagline = false,
  inverted = false,
}: {
  className?: string;
  showTagline?: boolean;
  inverted?: boolean;
}) {
  return (
    <Link
      href="/"
      className={cn("inline-flex items-center gap-2.5", className)}
      aria-label={`${copy.brand.name} — صفحهٔ اصلی`}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-9 items-center justify-center rounded-[10px]",
          inverted ? "bg-on-ink/10 text-on-ink" : "bg-surface-ink text-on-ink",
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-5"
        >
          <path d="M12 6.5C10.6 5.3 8.7 4.7 6.5 4.7c-.8 0-1.5.1-2 .2v13.4c.5-.1 1.2-.2 2-.2 2.2 0 4.1.6 5.5 1.8 1.4-1.2 3.3-1.8 5.5-1.8.8 0 1.5.1 2 .2V4.9c-.5-.1-1.2-.2-2-.2-2.2 0-4.1.6-5.5 1.8Z" />
          <path d="M12 6.5v13.4" />
        </svg>
      </span>
      <span className="flex flex-col leading-tight">
        <span
          className={cn(
            "text-[15px] font-bold",
            inverted ? "text-on-ink" : "text-ink",
          )}
        >
          {copy.brand.name}
        </span>
        {showTagline ? (
          <span
            className={cn(
              "type-caption",
              inverted ? "text-on-ink-muted" : "text-ink-muted",
            )}
          >
            {copy.brand.tagline}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
