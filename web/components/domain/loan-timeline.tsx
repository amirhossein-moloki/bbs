import { JalaliDate } from "@/components/format/jalali-date";
import type { LoanEvent } from "@/lib/types";

const actorLabels = {
  me: "شما",
  counterparty: "طرف مقابل",
  system: "سیستم",
} as const;

export function LoanTimeline({ events }: { events: LoanEvent[] }) {
  if (events.length === 0) {
    return <p className="type-body-sm text-ink-muted">هنوز رویدادی ثبت نشده است.</p>;
  }

  return (
    <ol className="relative flex flex-col gap-4 border-s border-border ps-4">
      {events.map((event) => (
        <li key={event.id} className="relative">
          <span
            aria-hidden
            className="absolute -start-[21px] top-1.5 size-2.5 rounded-pill border-2 border-surface bg-primary"
          />
          <p className="type-body-sm font-medium text-ink">{event.title}</p>
          <p className="type-caption text-ink-muted">
            {actorLabels[event.actor]} ·{" "}
            <JalaliDate value={event.created_at} style="datetime" />
          </p>
        </li>
      ))}
    </ol>
  );
}
