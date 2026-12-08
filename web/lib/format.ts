const faNumber = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 1,
});

const TIME_ZONE = "Asia/Tehran";

const dateFormatters = {
  short: new Intl.DateTimeFormat("fa-IR", {
    calendar: "persian",
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }),
  long: new Intl.DateTimeFormat("fa-IR", {
    calendar: "persian",
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "long",
    day: "numeric",
  }),
  weekday: new Intl.DateTimeFormat("fa-IR", {
    calendar: "persian",
    timeZone: TIME_ZONE,
    weekday: "long",
    month: "long",
    day: "numeric",
  }),
  time: new Intl.DateTimeFormat("fa-IR", {
    calendar: "persian",
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }),
  datetime: new Intl.DateTimeFormat("fa-IR", {
    calendar: "persian",
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }),
} as const;

export type JalaliDateStyle = keyof typeof dateFormatters;

const relativeFormatter = new Intl.RelativeTimeFormat("fa", {
  numeric: "auto",
});

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function toLatinDigits(input: string): string {
  return input
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

export function formatNumber(value: number): string {
  return faNumber.format(value);
}

/** Displays an integer IRR amount as Toman, per ADR-014 (IRR / 10). */
export function formatToman(amountIrr: number): string {
  return `${faNumber.format(amountIrr / 10)} تومان`;
}

export function formatJalaliDate(
  value: string | number | Date,
  style: JalaliDateStyle = "long",
): string {
  return dateFormatters[style].format(new Date(value));
}

export function formatJalaliDateTime(value: string | number | Date): string {
  return dateFormatters.datetime.format(new Date(value));
}

export function formatRelativeTime(
  value: string | number | Date,
  now: number = Date.now(),
): string {
  const diff = new Date(value).getTime() - now;
  const abs = Math.abs(diff);

  if (abs < HOUR) {
    return relativeFormatter.format(Math.round(diff / MINUTE), "minute");
  }
  if (abs < DAY) {
    return relativeFormatter.format(Math.round(diff / HOUR), "hour");
  }
  return relativeFormatter.format(Math.round(diff / DAY), "day");
}
