import { cn } from "@/lib/cn";
import { formatToman } from "@/lib/format";

export interface MoneyProps {
  /** Integer IRR amount; rendered as Toman (ADR-014). */
  irr: number;
  className?: string;
}

export function Money({ irr, className }: MoneyProps) {
  return (
    <span dir="rtl" className={cn("tabular-nums", className)}>
      {formatToman(irr)}
    </span>
  );
}
