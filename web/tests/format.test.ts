import { describe, expect, it } from "vitest";
import {
  formatJalaliDate,
  formatNumber,
  formatRelativeTime,
  formatToman,
  toLatinDigits,
  toPersianDigits,
} from "@/lib/format";

describe("money formatting", () => {
  it("renders IRR as Toman with Persian digits and the unit", () => {
    const output = formatToman(200_000);
    expect(output).toBe(`${formatNumber(20_000)} تومان`);
    expect(output).toContain("تومان");
  });

  it("keeps one decimal at most for IRR not divisible by 10", () => {
    const output = formatToman(200_005);
    expect(output).toBe(`${formatNumber(20_000.5)} تومان`);
  });
});

describe("jalali dates", () => {
  const sample = "2026-12-07T12:00:00Z";

  it("formats the long form in the Persian calendar", () => {
    const output = formatJalaliDate(sample, "long");
    expect(output).toContain("۱۴۰۵");
    expect(output).toContain("آذر");
  });

  it("includes the weekday when requested", () => {
    const output = formatJalaliDate(sample, "weekday");
    expect(output).toContain("آذر");
    expect(output).toMatch(/شنبه|یکشنبه|دوشنبه|سه‌شنبه|چهارشنبه|پنجشنبه|جمعه/);
  });

  it("formats a 24h time", () => {
    expect(formatJalaliDate(sample, "time")).toMatch(/[۰-۹]{2}:[۰-۹]{2}/);
  });
});

describe("relative time", () => {
  it("uses Persian relative wording", () => {
    const now = new Date("2026-12-07T12:00:00Z").getTime();
    const output = formatRelativeTime("2026-12-07T10:00:00Z", now);
    expect(output).toContain("ساعت");
  });
});

describe("digit conversion", () => {
  it("converts Persian and Arabic-Indic digits to Latin", () => {
    expect(toLatinDigits("۰۹۱۲٣٤")).toBe("091234");
  });

  it("converts Latin digits to Persian", () => {
    expect(toPersianDigits("0912")).toBe("۰۹۱۲");
  });

  it("round-trips a phone number", () => {
    expect(toPersianDigits(toLatinDigits("۰۹۱۲۳۴۵۶۷۸۹"))).toBe("۰۹۱۲۳۴۵۶۷۸۹");
  });
});
