import { cn } from "@/lib/cn";
import { formatJalaliDate, type JalaliDateStyle } from "@/lib/format";

export interface JalaliDateProps {
  value: string | number | Date;
  /** short | long | weekday | time | datetime */
  style?: JalaliDateStyle;
  className?: string;
}

export function JalaliDate({ value, style = "long", className }: JalaliDateProps) {
  return (
    <time dateTime={new Date(value).toISOString()} className={cn(className)}>
      {formatJalaliDate(value, style)}
    </time>
  );
}
