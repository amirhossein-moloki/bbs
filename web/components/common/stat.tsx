import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface StatProps {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "default" | "success" | "warning" | "danger";
  className?: string;
}

const tones = {
  default: "text-ink",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
} as const;

export function Stat({ label, value, hint, tone = "default", className }: StatProps) {
  return (
    <div className={cn("flex flex-col gap-1 border-t-2 border-border pt-3", className)}>
      <p className="type-caption text-ink-muted">{label}</p>
      <p className={cn("text-[2rem] leading-tight font-bold tabular-nums", tones[tone])}>
        {value}
      </p>
      {hint ? <p className="type-caption text-ink-subtle">{hint}</p> : null}
    </div>
  );
}
