"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { adminApiFetch, messageOf } from "@/lib/api/client";
import { formatNumber, formatToman, toLatinDigits } from "@/lib/format";
import type { SettingsValues } from "@/lib/types";

type Key = keyof SettingsValues;

interface FieldMeta {
  key: Key;
  label: string;
  hint: string;
  min: number;
  max: number;
  unit: "toman" | "percent" | "hours" | "days" | "count";
  readOnly?: boolean;
}

const SECTIONS: { title: string; note?: string; fields: FieldMeta[] }[] = [
  {
    title: "هزینهٔ مشارکت و صندوق",
    note: "مبالغ به تومان وارد می‌شوند و در سامانه به ریال ذخیره می‌گردند.",
    fields: [
      {
        key: "participation_amount_irr",
        label: "هزینهٔ مشارکت (تومان)",
        hint: "۱۰٬۰۰۰ تا ۵٬۰۰۰٬۰۰۰ تومان",
        min: 100_000,
        max: 50_000_000,
        unit: "toman",
      },
      {
        key: "fund_share_percent",
        label: "سهم صندوق از مشارکت (٪)",
        hint: "۰ تا ۱۰۰ درصد؛ باقی‌مانده سهم سکو است.",
        min: 0,
        max: 100,
        unit: "percent",
      },
      {
        key: "compensation_cap_irr",
        label: "سقف جبران خسارت (تومان)",
        hint: "۱۰٬۰۰۰ تا ۱۰٬۰۰۰٬۰۰۰ تومان",
        min: 100_000,
        max: 100_000_000,
        unit: "toman",
      },
    ],
  },
  {
    title: "مهلت‌ها",
    fields: [
      {
        key: "payment_deadline_hours",
        label: "مهلت پرداخت پس از پذیرش (ساعت)",
        hint: "۱ تا ۷۲ ساعت",
        min: 1,
        max: 72,
        unit: "hours",
      },
      {
        key: "request_expiry_hours",
        label: "انقضای درخواست (ساعت)",
        hint: "۱ تا ۱۶۸ ساعت",
        min: 1,
        max: 168,
        unit: "hours",
      },
    ],
  },
  {
    title: "محدودیت‌های امانت",
    fields: [
      {
        key: "active_loans_limit",
        label: "سقف امانت فعال هر کاربر",
        hint: "۱ تا ۱۰",
        min: 1,
        max: 10,
        unit: "count",
      },
      {
        key: "renewal_days",
        label: "مدت تمدید (روز)",
        hint: "۱ تا ۹۰ روز",
        min: 1,
        max: 90,
        unit: "days",
      },
      {
        key: "renewal_max_count",
        label: "حداکثر تعداد تمدید",
        hint: "طبق قاعدهٔ محصول، هر امانت فقط یک‌بار تمدید می‌شود.",
        min: 1,
        max: 1,
        unit: "count",
        readOnly: true,
      },
    ],
  },
  {
    title: "پنجره‌های زمانی",
    fields: [
      {
        key: "dispute_window_days",
        label: "مهلت ثبت اختلاف (روز)",
        hint: "۰ تا ۳۰ روز",
        min: 0,
        max: 30,
        unit: "days",
      },
      {
        key: "rating_window_days",
        label: "مهلت ثبت امتیاز (روز)",
        hint: "۰ تا ۹۰ روز",
        min: 0,
        max: 90,
        unit: "days",
      },
    ],
  },
  {
    title: "محدودیت فهرست کتاب",
    fields: [
      {
        key: "max_book_images",
        label: "حداکثر تصویر هر کتاب",
        hint: "۱ تا ۵",
        min: 1,
        max: 5,
        unit: "count",
      },
      {
        key: "max_active_listings",
        label: "حداکثر آگهی فعال هر کاربر",
        hint: "۱ تا ۱۰۰",
        min: 1,
        max: 100,
        unit: "count",
      },
    ],
  },
];

const ALL_FIELDS = SECTIONS.flatMap((section) => section.fields);
const MONEY_KEYS = new Set<Key>(["participation_amount_irr", "compensation_cap_irr"]);

function displayValue(key: Key, value: number): string {
  return String(MONEY_KEYS.has(key) ? value / 10 : value);
}

function parseValue(key: Key, input: string): number | null {
  const normalized = toLatinDigits(input).replace(/[,٬\s]/g, "");
  if (normalized === "") return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  const irr = MONEY_KEYS.has(key) ? Math.round(parsed * 10) : Math.round(parsed);
  return irr;
}

function pretty(key: Key, value: number): string {
  return MONEY_KEYS.has(key) ? formatToman(value) : formatNumber(value);
}

export function AdminSettingsForm({ settings }: { settings: SettingsValues }) {
  const router = useRouter();
  const { toast } = useToast();
  const [values, setValues] = useState<Record<Key, string>>(() => {
    const initial = {} as Record<Key, string>;
    for (const field of ALL_FIELDS) {
      initial[field.key] = displayValue(field.key, settings[field.key]);
    }
    return initial;
  });
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const changes = useMemo(() => {
    const diff: { field: FieldMeta; before: number; after: number }[] = [];
    for (const field of ALL_FIELDS) {
      const parsed = parseValue(field.key, values[field.key]);
      if (parsed !== null && parsed !== settings[field.key]) {
        diff.push({ field, before: settings[field.key], after: parsed });
      }
    }
    return diff;
  }, [values, settings]);

  function setValue(key: Key, next: string) {
    setValues((prev) => ({ ...prev, [key]: next }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  async function submit() {
    const nextErrors: Partial<Record<Key, string>> = {};
    const patch: Partial<SettingsValues> = {};
    for (const field of ALL_FIELDS) {
      if (field.readOnly) continue;
      const parsed = parseValue(field.key, values[field.key]);
      if (parsed === null) {
        nextErrors[field.key] = "مقدار معتبر وارد کنید.";
        continue;
      }
      if (parsed < field.min || parsed > field.max) {
        nextErrors[field.key] = `باید بین ${pretty(field.key, field.min)} و ${pretty(field.key, field.max)} باشد.`;
        continue;
      }
      if (parsed !== settings[field.key]) {
        (patch as Record<string, number>)[field.key] = parsed;
      }
    }
    setErrors(nextErrors);
    setApiError(null);
    if (Object.keys(nextErrors).length > 0) return;
    if (changes.length === 0) {
      toast({ title: "تغییری برای ذخیره نیست", tone: "info" });
      return;
    }
    setBusy(true);
    try {
      await adminApiFetch("/api/v1/admin/settings", { method: "PATCH", body: patch });
      toast({ title: "تنظیمات ذخیره شد", tone: "success" });
      router.refresh();
    } catch (caught) {
      setApiError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {SECTIONS.map((section) => (
        <section key={section.title} className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4">
          <div>
            <h2 className="type-h3 text-ink">{section.title}</h2>
            {section.note ? <p className="type-caption mt-1 text-ink-muted">{section.note}</p> : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {section.fields.map((field) => (
              <Input
                key={field.key}
                label={field.label}
                inputMode="numeric"
                value={values[field.key]}
                onChange={(event) => setValue(field.key, event.target.value)}
                hint={field.hint}
                disabled={field.readOnly}
                error={errors[field.key]}
              />
            ))}
          </div>
        </section>
      ))}

      <section className="flex flex-col gap-3 rounded-md border border-border bg-surface-muted p-4">
        <h2 className="type-h3 text-ink">پیش‌نمایش تغییرات</h2>
        {changes.length === 0 ? (
          <p className="type-body-sm text-ink-muted">هنوز تغییری نسبت به مقدار ذخیره‌شده اعمال نشده است.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {changes.map(({ field, before, after }) => (
              <li key={field.key} className="type-body-sm flex flex-wrap items-center gap-2 text-ink">
                <span className="text-ink-muted">{field.label}:</span>
                <span>{pretty(field.key, before)}</span>
                <span aria-hidden>←</span>
                <span className="font-medium">{pretty(field.key, after)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="type-caption text-ink-subtle">
          تغییرات روی محاسبات آینده اثر می‌گذارند و روی پرداخت‌ها و امانت‌های موجود اعمال نمی‌شوند.
          هر تغییر با مقدار قبلی و جدید در گزارش ممیزی ثبت می‌شود.
        </p>
        {apiError ? <p className="type-caption text-danger">{apiError}</p> : null}
        <div>
          <Button onClick={submit} loading={busy} disabled={changes.length === 0}>
            ذخیرهٔ تنظیمات
          </Button>
        </div>
      </section>
    </div>
  );
}
