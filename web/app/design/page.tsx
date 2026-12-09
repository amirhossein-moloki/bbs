import type { Metadata } from "next";
import { FoundationDemos, StaticShowcase } from "@/components/design/foundation-demos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup } from "@/components/ui/radio-group";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Design foundation",
  robots: { index: false, follow: false },
};

const palette = [
  { token: "--background", className: "bg-background border-border" },
  { token: "--surface", className: "bg-surface border-border" },
  { token: "--surface-muted", className: "bg-surface-muted border-border" },
  { token: "--primary", className: "bg-primary border-primary" },
  { token: "--primary-hover", className: "bg-primary-hover border-primary-hover" },
  { token: "--primary-soft", className: "bg-primary-soft border-border" },
  { token: "--accent", className: "bg-accent border-accent" },
  { token: "--accent-strong", className: "bg-accent-strong border-accent-strong" },
  { token: "--accent-soft", className: "bg-accent-soft border-border" },
  { token: "--success", className: "bg-success border-success" },
  { token: "--success-soft", className: "bg-success-soft border-border" },
  { token: "--warning", className: "bg-warning border-warning" },
  { token: "--warning-soft", className: "bg-warning-soft border-border" },
  { token: "--danger", className: "bg-danger border-danger" },
  { token: "--danger-strong", className: "bg-danger-strong border-danger-strong" },
  { token: "--danger-soft", className: "bg-danger-soft border-border" },
  { token: "--info", className: "bg-info border-info" },
  { token: "--info-soft", className: "bg-info-soft border-border" },
  { token: "--ink", className: "bg-ink border-ink" },
  { token: "--ink-muted", className: "bg-ink-muted border-ink-muted" },
  { token: "--border", className: "bg-border border-border" },
  { token: "--disabled", className: "bg-disabled border-border" },
  { token: "--surface-ink", className: "bg-surface-ink border-surface-ink" },
  { token: "--surface-ink-raised", className: "bg-surface-ink-raised border-surface-ink-raised" },
  { token: "--on-ink", className: "bg-on-ink border-on-ink" },
  { token: "--on-ink-muted", className: "bg-on-ink-muted border-on-ink-muted" },
  { token: "--on-ink-border", className: "bg-on-ink-border border-on-ink-border" },
] as const;

const typeScale = [
  { className: "type-display", label: "type-display · 40→64 · 800" },
  { className: "type-h1", label: "type-h1 · 40/32 · 700" },
  { className: "type-h2", label: "type-h2 · 32/28 · 700" },
  { className: "type-h3", label: "type-h3 · 24 · 700" },
  { className: "type-lead", label: "type-lead · 18 · 400" },
  { className: "type-body", label: "type-body · 16 · 400" },
  { className: "type-body-sm", label: "type-body-sm · 14 · 400" },
  { className: "type-label", label: "type-label · 14 · 500" },
  { className: "type-caption", label: "type-caption · 12 · 400" },
] as const;

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5 border-t border-border pt-10">
      <div className="flex flex-col gap-1">
        <h2 className="type-h2 text-ink">{title}</h2>
        {description ? (
          <p className="type-body-sm text-ink-muted">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export default function DesignFoundationPage() {
  return (
    <main className="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 py-10 md:px-6">
      <header className="flex flex-col gap-3 border-b border-border pb-8">
        <p className="eyebrow">مرجع زنده</p>
        <h1 className="type-display max-w-2xl text-ink">پایهٔ طراحی BSS</h1>
        <p className="type-body max-w-2xl text-ink-muted">
          مرجع زندهٔ توکن‌ها و کامپوننت‌های پایه. مستندات مرجع در
          <span dir="ltr" className="mx-1 font-mono text-sm">
            docs/07-design/
          </span>
          قرار دارد.
        </p>
      </header>

      <Section
        title="رنگ‌ها"
        description="یک محور رنگی (زمردی) روی کاغذ؛ سبز جنگلی فقط برای نوارهای تأکیدی تمام‌عرض."
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {palette.map((item) => (
            <div
              key={item.token}
              className="flex items-center gap-3 border border-border bg-surface p-2"
            >
              <span
                className={cn(
                  "size-9 shrink-0 rounded-sm border",
                  item.className,
                )}
              />
              <code dir="ltr" className="text-xs text-ink-muted">
                {item.token}
              </code>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4 rounded-sm bg-surface-ink p-6">
          <p className="eyebrow-on-ink">نوار جنگلی</p>
          <p className="type-h3 max-w-lg text-on-ink">
            کتاب‌های شهر، در دست همه. امانت کتاب، بدون اجاره.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="onDark">دکمهٔ روشن</Button>
            <Button variant="onDark" size="sm">
              کوچک
            </Button>
          </div>
        </div>
      </Section>

      <Section title="تایپوگرافی" description="وزیرمتن؛ مقیاس نمایشی برای تیترهای صفحهٔ اصلی و صفحات عمومی.">
        <div className="flex flex-col gap-4 border border-border bg-surface p-4 md:p-6">
          <p className="eyebrow">برچسب بخش</p>
          {typeScale.map((item) => (
            <div key={item.className} className="flex flex-col gap-1">
              <code dir="ltr" className="text-xs text-ink-subtle">
                {item.label}
              </code>
              <p className={cn(item.className, "text-ink")}>
                کتاب خوب، دوستی است که هرگز تنهایت نمی‌گذارد.
              </p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="دکمه‌ها">
        <div className="flex flex-col gap-4 rounded-sm border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button>اصلی</Button>
            <Button variant="secondary">ثانویه</Button>
            <Button variant="ghost">شبح</Button>
            <Button variant="danger">خطر</Button>
            <Button loading>در حال ذخیره</Button>
            <Button disabled>غیرفعال</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm">کوچک</Button>
            <Button size="md">متوسط</Button>
            <Button size="lg">بزرگ</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-sm bg-surface-ink p-4">
            <Button variant="onDark">روی زمینهٔ تیره</Button>
            <Button variant="onDark" size="sm">
              کوچک
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-sm bg-primary p-4">
            <Button variant="inverse">معکوس روی اصلی</Button>
            <Button variant="onDark">روشن</Button>
          </div>
        </div>
      </Section>

      <Section title="فرم‌ها">
        <div className="grid gap-4 rounded-sm border border-border bg-surface p-4 md:grid-cols-2">
          <Input label="عنوان کتاب" placeholder="مثلاً کیمیاگر" />
          <Input
            label="عنوان کتاب (خطا)"
            defaultValue="ک"
            error="عنوان باید حداقل ۲ کاراکتر باشد."
          />
          <Select
            label="دسته‌بندی"
            options={[
              { value: "fiction", label: "داستان" },
              { value: "history", label: "تاریخ" },
            ]}
            placeholder="انتخاب کنید"
          />
          <Textarea
            label="توضیحات"
            maxLength={1000}
            value="وضعیت جلد سالم است."
            hint="حداکثر ۱۰۰۰ کاراکتر."
            readOnly
          />
          <RadioGroup
            legend="مدت امانت"
            name="duration"
            options={[
              { value: "15", label: "۱۵ روز" },
              { value: "30", label: "۳۰ روز" },
            ]}
          />
          <div className="flex flex-col gap-2">
            <p className="type-label text-ink">اسکلتون</p>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </Section>

      <Section title="نمایش‌ها">
        <StaticShowcase />
      </Section>

      <Section title="تعامل‌ها">
        <FoundationDemos />
      </Section>
    </main>
  );
}
