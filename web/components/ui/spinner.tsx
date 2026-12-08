import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";

export function Spinner({ className }: { className?: string }) {
  return (
    <span role="status" className="inline-flex items-center">
      <Loader2
        aria-hidden
        className={cn("size-5 animate-spin text-primary", className)}
      />
      <span className="sr-only">{copy.common.loading}</span>
    </span>
  );
}
