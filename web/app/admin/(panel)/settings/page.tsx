import type { Metadata } from "next";
import { AdminSettingsForm } from "@/components/admin/admin-settings-form";
import { requireAdmin } from "@/lib/server/auth";
import { getSettings } from "@/server/mock/admin";

export const metadata: Metadata = { title: "تنظیمات" };
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const admin = await requireAdmin("settings");
  const settings = getSettings(admin);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1.5 border-b border-border pb-6">
        <p className="eyebrow">پیکربندی</p>
        <h1 className="type-h2 text-ink">تنظیمات سامانه</h1>
        <p className="type-body-sm text-ink-muted">
          این مقادیر قواعد مالی و مهلت‌های کل سامانه را کنترل می‌کنند. برای تغییرات حساس، پیش از
          ذخیره پیش‌نمایش تفاوت‌ها را بررسی کنید.
        </p>
      </div>
      <AdminSettingsForm settings={settings} />
    </div>
  );
}
