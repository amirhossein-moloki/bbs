"use client";

import {
  useRef,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import { cn } from "@/lib/cn";
import { toLatinDigits, toPersianDigits } from "@/lib/format";

export interface CodeInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  length?: number;
  hint?: string;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  id?: string;
}

export function CodeInput({
  label,
  value,
  onChange,
  onComplete,
  length = 6,
  hint,
  error,
  disabled = false,
  autoFocus = false,
  id,
}: CodeInputProps) {
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const errorId = id ? `${id}-error` : undefined;
  const hintId = id ? `${id}-hint` : undefined;

  function setCode(next: string) {
    const code = next.slice(0, length);
    onChange(code);
    if (code.length === length) {
      onComplete?.(code);
    }
  }

  function focusAt(index: number) {
    const target = inputs.current[Math.min(Math.max(index, 0), length - 1)];
    target?.focus();
    target?.select();
  }

  function handleChange(index: number, raw: string) {
    const digits = toLatinDigits(raw).replace(/\D/g, "");
    const chars = Array.from({ length }, (_, i) => value[i] ?? "");
    if (!digits) {
      chars[index] = "";
      onChange(chars.join("").trimEnd());
      return;
    }
    for (let offset = 0; offset < digits.length && index + offset < length; offset += 1) {
      chars[index + offset] = digits[offset];
    }
    const next = chars.join("").trimEnd();
    setCode(next);
    focusAt(Math.min(index + digits.length, length - 1));
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !value[index] && index > 0) {
      event.preventDefault();
      const chars = Array.from({ length }, (_, i) => value[i] ?? "");
      chars[index - 1] = "";
      onChange(chars.join("").trimEnd());
      focusAt(index - 1);
      return;
    }
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      focusAt(index - 1);
    }
    if (event.key === "ArrowRight" && index < length - 1) {
      event.preventDefault();
      focusAt(index + 1);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = toLatinDigits(event.clipboardData.getData("text"))
      .replace(/\D/g, "")
      .slice(0, length);
    if (!pasted) {
      return;
    }
    setCode(pasted);
    focusAt(pasted.length - 1);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="type-label text-ink">{label}</span>
      <div
        role="group"
        aria-label={label}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        dir="ltr"
        className="flex justify-center gap-2"
      >
        {Array.from({ length }, (_, index) => (
          <input
            key={index}
            ref={(element) => {
              inputs.current[index] = element;
            }}
            id={index === 0 ? id : undefined}
            autoFocus={autoFocus && index === 0}
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            pattern="[0-9]*"
            disabled={disabled}
            value={value[index] ?? ""}
            aria-label={`${label}، رقم ${toPersianDigits(index + 1)}`}
            aria-invalid={error ? true : undefined}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={handlePaste}
            onFocus={(event) => event.currentTarget.select()}
            className={cn(
              "type-h3 h-13 w-11 rounded-sm border bg-surface text-center text-ink",
              "disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-text",
              error ? "border-danger" : "border-border",
            )}
          />
        ))}
      </div>
      {hint && !error ? (
        <p id={hintId} className="type-caption text-center text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="type-caption text-center text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
