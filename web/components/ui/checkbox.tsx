"use client";

import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/cn";

export interface CheckboxProps extends Omit<ComponentProps<"input">, "type"> {
  label: string;
  hint?: string;
  error?: string;
}

export function Checkbox({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: CheckboxProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const descId = `${inputId}-desc`;

  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={inputId}
        className="flex min-h-11 cursor-pointer items-center gap-3"
      >
        <input
          type="checkbox"
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? descId : undefined}
          className={cn(
            "size-5 shrink-0 accent-[var(--primary)] disabled:cursor-not-allowed",
            className,
          )}
          {...props}
        />
        <span className="type-body text-ink">{label}</span>
      </label>
      {hint && !error ? (
        <p id={descId} className="type-caption text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={descId} className="type-caption text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
