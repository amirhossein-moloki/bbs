"use client";

import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { Label } from "@/components/ui/label";
import { toPersianDigits } from "@/lib/format";

export interface TextareaProps extends ComponentProps<"textarea"> {
  label: string;
  hint?: string;
  error?: string;
}

export function Textarea({
  label,
  hint,
  error,
  id,
  maxLength,
  value,
  className,
  ...props
}: TextareaProps) {
  const autoId = useId();
  const textareaId = id ?? autoId;
  const hintId = `${textareaId}-hint`;
  const errorId = `${textareaId}-error`;
  const length = String(value ?? "").length;
  const showCounter = maxLength !== undefined && length > maxLength - 100;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={textareaId}>{label}</Label>
      <textarea
        id={textareaId}
        value={value}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={cn(
          "type-body min-h-28 w-full rounded-sm border bg-surface px-3 py-2 text-ink",
          "placeholder:text-ink-subtle",
          "disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-text",
          error ? "border-danger" : "border-border",
          className,
        )}
        {...props}
      />
      <div className="flex items-start justify-between gap-2">
        <div>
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
        {showCounter && maxLength ? (
          <p aria-live="polite" className="type-caption shrink-0 text-ink-muted">
            {toPersianDigits(length)} / {toPersianDigits(maxLength)}
          </p>
        ) : null}
      </div>
    </div>
  );
}
