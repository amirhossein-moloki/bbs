import { cn } from "@/lib/cn";

const tones = [
  "bg-primary-soft text-primary-hover",
  "bg-accent-soft text-accent-strong",
  "bg-success-soft text-success",
  "bg-info-soft text-info",
] as const;

const sizes = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-base",
} as const;

export interface AvatarProps {
  name: string;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
}

function toneFor(seed: string): string {
  let hash = 0;
  for (const char of seed) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }
  return tones[Math.abs(hash) % tones.length];
}

export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  const initials = name.trim().slice(0, 2);

  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-pill font-medium",
        sizes[size],
        !src && toneFor(name),
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote avatar URLs are arbitrary storage hosts
        <img
          src={src}
          alt=""
          aria-hidden
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden>{initials}</span>
      )}
    </span>
  );
}
