"use client";

import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { Label } from "@/components/ui/label";

export interface InputProps extends ComponentProps<"input"> {
  label: string;
  hint?: string;
  error?: string;
}

export function Input({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={inputId}>{label}</Label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={cn(
          "type-body h-12 w-full rounded-sm border bg-surface px-3.5 text-ink transition-colors",
          "placeholder:text-ink-subtle",
          "focus:border-primary",
          "disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-text",
          error ? "border-danger" : "border-border",
          className,
        )}
        {...props}
      />
      {hint && !error ? (
        <p id={hintId} className="type-caption text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="type-caption text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
