import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const sizes = {
  shell: "max-w-[1120px]",
  reading: "max-w-[720px]",
  form: "max-w-[560px]",
  auth: "max-w-[400px]",
  wide: "max-w-[1280px]",
} as const;

export interface ContainerProps {
  size?: keyof typeof sizes;
  className?: string;
  children: ReactNode;
}

export function Container({ size = "shell", className, children }: ContainerProps) {
  return (
    <div className={cn("mx-auto w-full px-4 md:px-6", sizes[size], className)}>
      {children}
    </div>
  );
}
