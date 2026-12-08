import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

export interface ErrorStateProps {
  title?: string;
  message: string;
  action?: ReactNode;
}

export function ErrorState({
  title = "مشکلی پیش آمد",
  message,
  action,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-md border border-danger/30 bg-danger-soft p-8 text-center"
    >
      <TriangleAlert aria-hidden className="size-10 text-danger" />
      <p className="type-body font-medium text-ink">{title}</p>
      <p className="type-body-sm text-ink-muted">{message}</p>
      {action}
    </div>
  );
}
