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
    <div className={cn("rounded-md border border-border bg-surface p-4", className)}>
      <p className="type-caption text-ink-muted">{label}</p>
      <p className={cn("type-h3 mt-1", tones[tone])}>{value}</p>
      {hint ? <p className="type-caption mt-1 text-ink-muted">{hint}</p> : null}
    </div>
  );
}
