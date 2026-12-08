import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type AlertTone = "info" | "success" | "warning" | "danger";

const toneStyles: Record<AlertTone, { wrapper: string; Icon: LucideIcon }> = {
  info: { wrapper: "border-info/30 bg-info-soft text-info", Icon: Info },
  success: {
    wrapper: "border-success/30 bg-success-soft text-success",
    Icon: CircleCheck,
  },
  warning: {
    wrapper: "border-warning/30 bg-warning-soft text-warning",
    Icon: TriangleAlert,
  },
  danger: {
    wrapper: "border-danger/30 bg-danger-soft text-danger",
    Icon: CircleAlert,
  },
};

export interface AlertProps {
  tone?: AlertTone;
  title: string;
  children?: ReactNode;
  className?: string;
}

export function Alert({
  tone = "info",
  title,
  children,
  className,
}: AlertProps) {
  const { wrapper, Icon } = toneStyles[tone];

  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className={cn(
        "flex gap-3 rounded-md border p-3",
        wrapper,
        className,
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div className="flex flex-col gap-0.5">
        <p className="type-label">{title}</p>
        {children ? (
          <div className="type-body-sm text-ink-muted">{children}</div>
        ) : null}
      </div>
    </div>
  );
}
