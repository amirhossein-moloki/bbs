import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <Container className="py-8 md:py-12">
      <div role="status" className="flex flex-col gap-8">
        <span className="sr-only">در حال بارگذاری…</span>
        <div className="flex flex-col gap-3 border-b border-border pb-6">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-9 w-2/3 max-w-sm" />
          <Skeleton className="h-4 w-1/2 max-w-xs" />
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex flex-col gap-3">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          ))}
        </div>
      </div>
    </Container>
  );
}
