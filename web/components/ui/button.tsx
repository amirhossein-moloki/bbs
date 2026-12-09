import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-sm font-medium transition-[background-color,border-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:border-transparent disabled:bg-disabled disabled:text-disabled-text",
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-on-primary shadow-card hover:bg-primary-hover active:bg-primary-hover",
        secondary:
          "border border-border-strong/50 bg-surface text-ink hover:border-border-strong hover:bg-surface-muted active:bg-surface-muted",
        ghost: "bg-transparent text-ink-muted hover:bg-surface-muted hover:text-ink",
        danger: "bg-danger text-white hover:bg-danger-strong active:bg-danger-strong",
        inverse:
          "bg-on-ink text-ink hover:bg-on-ink/90 active:bg-on-ink/90 focus-visible:outline-on-ink",
        onDark:
          "border border-on-ink-border bg-transparent text-on-ink hover:bg-on-ink/10 active:bg-on-ink/10 focus-visible:outline-on-ink",
      },
      size: {
        sm: "type-body-sm h-9 px-3.5",
        md: "type-body h-11 px-5",
        lg: "type-body h-12 px-6",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends ComponentProps<"button">,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export function Button({
  variant,
  size,
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {loading ? (
        <Loader2 aria-hidden className="size-4 animate-spin" />
      ) : null}
      {children}
    </button>
  );
}
