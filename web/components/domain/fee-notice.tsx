import Link from "next/link";
import { Info, ShieldCheck } from "lucide-react";
import { Money } from "@/components/format/money";
import { cn } from "@/lib/cn";

export function FeeNotice({
  amountIrr,
  className,
  title = "هزینهٔ ثابت مشارکت",
  children,
}: {
  amountIrr: number;
  className?: string;
  title?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("overflow-hidden rounded-md border border-border bg-surface", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <p className="type-label inline-flex items-center gap-2 text-ink">
          <ShieldCheck aria-hidden className="size-4 text-primary" />
          {title}
        </p>
        <p className="type-h3 text-ink">
          <Money irr={amountIrr} />
        </p>
      </div>
      <p className="px-4 py-3 type-body-sm text-ink-muted">
        {children ??
          "این مبلغ اجارهٔ کتاب نیست؛ هزینهٔ مشارکت در صندوق جبران خسارت است و پیش از تحویل کتاب قابل بازگشت است."}
      </p>
    </div>
  );
}

export function RefundPolicyNote() {
  return (
    <p className="type-caption flex items-start gap-1.5 text-ink-muted">
      <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      پس از تحویل کتاب، هزینهٔ مشارکت قابل بازگشت نیست.
      <Link href="/fund-rules" className="underline underline-offset-2 hover:text-ink">
        قوانین صندوق
      </Link>
    </p>
  );
}
