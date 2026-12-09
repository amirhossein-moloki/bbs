"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export interface DialogContentProps
  extends ComponentProps<typeof DialogPrimitive.Content> {
  title: string;
  description?: string;
  /** Center dialog on all screens, or a bottom sheet (mobile pattern). */
  variant?: "center" | "sheet";
  hideClose?: boolean;
}

export function DialogContent({
  title,
  description,
  variant = "center",
  hideClose = false,
  className,
  children,
  ...props
}: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="z-overlay fixed inset-0 animate-overlay bg-overlay" />
      <DialogPrimitive.Content
        className={cn(
          "z-modal fixed bg-surface-elevated p-6 shadow-modal",
          variant === "center"
            ? "left-1/2 top-1/2 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto animate-dialog rounded-md"
            : "inset-x-0 bottom-0 max-h-[85vh] animate-sheet overflow-y-auto rounded-t-md",
          className,
        )}
        {...props}
      >
        <DialogPrimitive.Title className="type-h3 text-ink">
          {title}
        </DialogPrimitive.Title>
        {description ? (
          <DialogPrimitive.Description className="type-body-sm mt-1 text-ink-muted">
            {description}
          </DialogPrimitive.Description>
        ) : null}
        <div className="mt-4">{children}</div>
        {!hideClose ? (
          <DialogPrimitive.Close
            className="absolute end-4 top-4 inline-flex size-11 items-center justify-center rounded-sm text-ink-muted hover:bg-surface-muted"
            aria-label={copy.common.close}
          >
            <X aria-hidden className="size-5" />
          </DialogPrimitive.Close>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
