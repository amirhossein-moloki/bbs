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
          "flex size-10 items-center justify-center rounded-sm font-bold",
          inverted
            ? "bg-on-primary/15 text-on-primary"
            : "bg-primary text-on-primary",
        )}
      >
        آ
      </span>
      <span className="flex flex-col leading-tight">
        <span
          className={cn(
            "type-body font-bold tracking-tight",
            inverted ? "text-on-primary" : "text-ink",
          )}
        >
          {copy.brand.name}
        </span>
        {showTagline ? (
          <span
            className={cn(
              "type-caption",
              inverted ? "text-on-primary/80" : "text-ink-muted",
            )}
          >
            {copy.brand.tagline}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
