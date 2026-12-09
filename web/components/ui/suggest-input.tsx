"use client";

import { useId, useRef, useState, type ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { Label } from "@/components/ui/label";

export interface SuggestInputProps<T> extends Omit<ComponentProps<"input">, "value" | "onChange"> {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  getSuggestions: (query: string) => Promise<T[]>;
  itemLabel: (item: T) => string;
  onPick?: (item: T) => void;
  hint?: string;
  error?: string;
}

export function SuggestInput<T>({
  label,
  value,
  onValueChange,
  getSuggestions,
  itemLabel,
  onPick,
  hint,
  error,
  id,
  className,
  ...props
}: SuggestInputProps<T>) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const listId = `${inputId}-list`;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const [items, setItems] = useState<T[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  function pick(item: T) {
    setOpen(false);
    setActive(-1);
    setItems([]);
    onValueChange(itemLabel(item));
    onPick?.(item);
  }

  function handleChange(next: string) {
    onValueChange(next);
    if (timer.current) clearTimeout(timer.current);
    const query = next.trim();
    if (!query) {
      setOpen(false);
      setItems([]);
      return;
    }
    const current = ++seq.current;
    timer.current = setTimeout(() => {
      getSuggestions(query)
        .then((results) => {
          if (seq.current !== current) return;
          setItems(results);
          setActive(-1);
          setOpen(results.length > 0);
        })
        .catch(() => {
          if (seq.current !== current) return;
          setOpen(false);
        });
    }, 300);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || items.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (index + 1) % items.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index <= 0 ? items.length - 1 : index - 1));
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      pick(items[active]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative flex flex-col gap-1.5">
      <Label htmlFor={inputId}>{label}</Label>
      <input
        id={inputId}
        role="combobox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        autoComplete="off"
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => setOpen(false)}
        className={cn(
          "type-body h-11 w-full rounded-sm border bg-surface px-3 text-ink",
          "placeholder:text-ink-subtle",
          "disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-text",
          error ? "border-danger" : "border-border",
          className,
        )}
        {...props}
      />
      {open && items.length > 0 ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-full z-20 mt-1 flex-col overflow-hidden rounded-sm border border-border bg-surface shadow-sm"
        >
          {items.map((item, index) => (
            <li
              key={`${listId}-${index}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(item)}
              onMouseEnter={() => setActive(index)}
              className={cn(
                "type-body-sm flex min-h-11 cursor-pointer items-center px-3 text-start text-ink",
                index === active ? "bg-surface-muted" : "bg-surface",
              )}
            >
              {itemLabel(item)}
            </li>
          ))}
        </ul>
      ) : null}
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
