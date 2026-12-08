import { Star } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatNumber, toPersianDigits } from "@/lib/format";

export interface StarsProps {
  value: number | null;
  count?: number;
  size?: "sm" | "md";
  showValue?: boolean;
  className?: string;
}

export function Stars({
  value,
  count,
  size = "sm",
  showValue = true,
  className,
}: StarsProps) {
  const starSize = size === "sm" ? "size-4" : "size-5";
  const rounded = value ?? 0;

  return (
    <span
      className={cn("inline-flex items-center gap-1 text-accent-strong", className)}
      aria-label={
        value === null
          ? "بدون امتیاز"
          : `امتیاز ${toPersianDigits(value.toFixed(1))} از ۵${count ? `، از ${formatNumber(count)} نظر` : ""}`
      }
    >
      <span aria-hidden className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={cn(
              starSize,
              star <= Math.round(rounded)
                ? "fill-current"
                : "fill-none text-border-strong",
            )}
          />
        ))}
      </span>
      {showValue ? (
        <span aria-hidden className="type-caption text-ink-muted">
          {value === null ? "بدون امتیاز" : toPersianDigits(value.toFixed(1))}
          {count ? ` (${formatNumber(count)})` : ""}
        </span>
      ) : null}
    </span>
  );
}
