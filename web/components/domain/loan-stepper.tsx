import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { toPersianDigits } from "@/lib/format";
import type { LoanStatus } from "@/lib/types";

const steps = [
  { key: "payment", label: "پرداخت مشارکت" },
  { key: "handover", label: "تحویل کتاب" },
  { key: "active", label: "در امانت" },
  { key: "returned", label: "بازگشت و تکمیل" },
] as const;

function currentStep(status: LoanStatus): number {
  switch (status) {
    case "awaiting_payment":
      return 0;
    case "awaiting_handover":
      return 1;
    case "active":
      return 2;
    case "completed":
      return 4;
    default:
      return -1;
  }
}

export function LoanStepper({ status }: { status: LoanStatus }) {
  const current = currentStep(status);
  if (current === -1) return null;

  return (
    <ol className="flex items-start gap-0" aria-label="مراحل امانت">
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={step.key} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="flex w-full items-center">
              <span
                aria-hidden
                className={cn(
                  "h-0.5 flex-1",
                  index === 0 ? "bg-transparent" : done || active ? "bg-primary" : "bg-border",
                )}
              />
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-pill border type-caption font-bold",
                  done && "border-primary bg-primary text-on-primary",
                  active && "border-primary bg-primary-soft text-primary-hover",
                  !done && !active && "border-border bg-surface text-ink-subtle",
                )}
              >
                {done ? <Check aria-hidden className="size-4" /> : toPersianDigits(index + 1)}
              </span>
              <span
                aria-hidden
                className={cn(
                  "h-0.5 flex-1",
                  index === steps.length - 1
                    ? "bg-transparent"
                    : done
                      ? "bg-primary"
                      : "bg-border",
                )}
              />
            </div>
            <span
              className={cn(
                "type-caption text-center",
                active ? "font-medium text-primary-hover" : "text-ink-muted",
              )}
              aria-current={active ? "step" : undefined}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
