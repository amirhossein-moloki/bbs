"use client";

import { useEffect, useId, useRef, useState, type ComponentProps } from "react";
import { Loader2 } from "lucide-react";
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
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);
  const focused = useRef(false);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function pick(item: T) {
    setOpen(false);
    setActive(-1);
    setItems([]);
    setLoading(false);
    setSearched(false);
    onValueChange(itemLabel(item));
    onPick?.(item);
  }

  function runSearch(query: string, delay: number) {
    if (timer.current) clearTimeout(timer.current);
    if (!query) {
      setOpen(false);
      setItems([]);
      setLoading(false);
      setSearched(false);
      return;
    }
    const current = ++seq.current;
    setLoading(true);
    const run = () =>
      getSuggestions(query)
        .then((results) => {
          if (seq.current !== current) return;
          setItems(results);
          setActive(-1);
          setLoading(false);
          setSearched(true);
          if (focused.current) setOpen(true);
        })
        .catch(() => {
          if (seq.current !== current) return;
          setLoading(false);
          setSearched(true);
          setOpen(false);
        });
    if (delay > 0) timer.current = setTimeout(run, delay);
    else void run();
  }

  function handleChange(next: string) {
    onValueChange(next);
    runSearch(next.trim(), 300);
  }

  function handleFocus() {
    focused.current = true;
    if (items.length > 0) {
      setOpen(true);
    } else if (value.trim()) {
      runSearch(value.trim(), 0);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || items.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (index + 1) % items.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index <= 0 ? items.length - 1 : index - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      pick(items[active >= 0 ? active : 0]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const showList = open && (items.length > 0 || (!loading && searched));
  const showEmpty = open && !loading && searched && items.length === 0;

  return (
    <div className="relative flex flex-col gap-1.5">
      <Label htmlFor={inputId}>{label}</Label>
      <input
        id={inputId}
        role="combobox"
        aria-expanded={showList}
        aria-controls={showList ? listId : undefined}
        aria-autocomplete="list"
        aria-haspopup="listbox"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        autoComplete="off"
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          focused.current = false;
          setOpen(false);
        }}
        className={cn(
          "type-body h-11 w-full rounded-sm border bg-surface px-3 text-ink",
          "placeholder:text-ink-subtle",
          "disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-text",
          error ? "border-danger" : "border-border",
          className,
        )}
        {...props}
      />
      {loading && !showList ? (
        <Loader2
          aria-hidden
          className="pointer-events-none absolute end-3 top-9 size-4 animate-spin text-ink-subtle"
        />
      ) : null}
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 flex-col overflow-y-auto overscroll-contain rounded-sm border border-border bg-surface shadow-sm"
        >
          {showEmpty ? (
            <li className="type-caption px-3 py-3 text-ink-muted">
              نتیجه‌ای پیدا نشد؛ می‌توانید متن را دستی وارد کنید.
            </li>
          ) : (
            items.map((item, index) => (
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
            ))
          )}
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
