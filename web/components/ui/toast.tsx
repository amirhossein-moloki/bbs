"use client";

import * as ToastPrimitive from "@radix-ui/react-toast";
import { CircleAlert, CircleCheck, Info } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";

type ToastTone = "success" | "danger" | "info";

interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
}

interface ToastRecord extends ToastInput {
  id: number;
}

interface ToastContextValue {
  toast: (input: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const toneStyles: Record<ToastTone, string> = {
  success: "text-success",
  danger: "text-danger",
  info: "text-info",
};

const toneIcons = {
  success: CircleCheck,
  danger: CircleAlert,
  info: Info,
} as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastRecord[]>([]);

  const toast = useCallback((input: ToastInput) => {
    setItems((current) => [...current, { ...input, id: Date.now() }]);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      <ToastPrimitive.Provider swipeDirection="right" duration={4000}>
        {children}
        <ToastPrimitive.Viewport className="z-toast pointer-events-none fixed inset-x-0 top-16 flex flex-col items-center gap-2 p-4 outline-none md:top-20" />
        {items.map((item) => {
          const tone = item.tone ?? "info";
          const Icon = toneIcons[tone];

          return (
            <ToastPrimitive.Root
              key={item.id}
              open
              onOpenChange={(open) => {
                if (!open) {
                  setItems((current) =>
                    current.filter((toast) => toast.id !== item.id),
                  );
                }
              }}
              className={cn(
                "pointer-events-auto flex w-full max-w-sm animate-toast items-start gap-3 rounded-md border bg-surface-elevated p-3 shadow-modal",
              )}
            >
              <span className={cn("mt-0.5 shrink-0", toneStyles[tone])}>
                <Icon aria-hidden className="size-5" />
              </span>
              <div className="flex flex-col gap-0.5">
                <ToastPrimitive.Title className="type-label text-ink">
                  {item.title}
                </ToastPrimitive.Title>
                {item.description ? (
                  <ToastPrimitive.Description className="type-body-sm text-ink-muted">
                    {item.description}
                  </ToastPrimitive.Description>
                ) : null}
              </div>
            </ToastPrimitive.Root>
          );
        })}
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (!value) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return value;
}
