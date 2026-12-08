"use client";

import type { FieldsetHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface RadioOption {
  value: string;
  label: string;
  hint?: string;
}

export interface RadioGroupProps
  extends Omit<FieldsetHTMLAttributes<HTMLFieldSetElement>, "onChange"> {
  legend: string;
  name: string;
  options: RadioOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  error?: string;
}

export function RadioGroup({
  legend,
  name,
  options,
  value,
  onValueChange,
  error,
  className,
  ...props
}: RadioGroupProps) {
  return (
    <fieldset className={cn("flex flex-col gap-2", className)} {...props}>
      <legend className="type-label mb-1 text-ink">{legend}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className="flex min-h-11 cursor-pointer items-center gap-3"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onValueChange?.(option.value)}
            className="size-5 shrink-0 accent-[var(--primary)]"
          />
          <span className="type-body text-ink">
            {option.label}
            {option.hint ? (
              <span className="type-caption block text-ink-muted">
                {option.hint}
              </span>
            ) : null}
          </span>
        </label>
      ))}
      {error ? (
        <p className="type-caption text-danger">{error}</p>
      ) : null}
    </fieldset>
  );
}
