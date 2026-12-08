"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { useToast } from "@/components/ui/toast";
import { apiFetch, messageOf } from "@/lib/api/client";
import { imageFileError } from "@/lib/files";
import { toPersianDigits } from "@/lib/format";
import { validateBio, validateDisplayName } from "@/lib/validation";
import type { UserMe } from "@/lib/types";

export function ProfileForm({
  me,
  cities,
}: {
  me: UserMe;
  cities: { id: number; name_fa: string }[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [displayName, setDisplayName] = useState(me.display_name);
  const [cityId, setCityId] = useState(String(me.city.id));
  const [bio, setBio] = useState(me.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(me.avatar_url);
  const [errors, setErrors] = useState<{ name?: string; bio?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    try {
      await apiFetch("/api/v1/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } catch (err) {
      setLoggingOut(false);
      setError(messageOf(err));
    }
  }

  async function save() {
    const nameError = validateDisplayName(displayName);
    const bioError = validateBio(bio);
    if (nameError || bioError) {
      setErrors({ name: nameError ?? undefined, bio: bioError ?? undefined });
      return;
    }
    setErrors({});
    setError(null);
    setBusy(true);
    try {
      await apiFetch<UserMe>("/api/v1/me", {
        method: "PATCH",
        body: {
          display_name: displayName.trim(),
          city_id: Number(cityId),
          bio: bio.trim() || null,
        },
      });
      toast({ title: "پروفایل به‌روزرسانی شد.", tone: "success" });
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    const fileError = imageFileError(file);
    if (fileError) {
      setError(fileError);
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const result = await apiFetch<{ avatar_url: string | null }>("/api/v1/me/avatar", {
        method: "POST",
        body: form,
      });
      setAvatarUrl(result.avatar_url);
      toast({ title: "تصویر پروفایل تغییر کرد.", tone: "success" });
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-4 rounded-md border border-border bg-surface p-4">
        <Avatar name={displayName || me.display_name} src={avatarUrl} size="lg" />
        <div className="flex flex-col gap-1">
          <p className="type-label text-ink">تصویر پروفایل</p>
          <p className="type-caption text-ink-muted">
            JPEG، PNG یا WebP، حداکثر ۵ مگابایت. تصویر در پروفایل عمومی دیده
            می‌شود.
          </p>
          <div className="flex items-center gap-2 pt-1">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              id="avatar-input"
              onChange={(event) => void upload(event.target.files?.[0])}
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? (
                <Loader2 aria-hidden className="size-4 animate-spin" />
              ) : (
                <Camera aria-hidden className="size-4" />
              )}
              {uploading ? "در حال بارگذاری…" : "انتخاب تصویر"}
            </Button>
          </div>
        </div>
      </div>

      {error ? <Alert tone="danger" title="ذخیره نشد">{error}</Alert> : null}

      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Input
          label="نام نمایشی"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={40}
          error={errors.name}
          hint="برای دیگران در کتاب‌ها و پروفایل نمایش داده می‌شود."
        />
        <Select
          label="شهر"
          value={cityId}
          onChange={(event) => setCityId(event.target.value)}
          options={cities.map((city) => ({
            value: String(city.id),
            label: city.name_fa,
          }))}
        />
        <Textarea
          label="دربارهٔ من"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          maxLength={300}
          hint="یک معرفی کوتاه از خودتان و علاقه‌های کتابی‌تان."
          error={errors.bio}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-muted p-3">
          <div>
            <p className="type-caption text-ink-muted">شمارهٔ موبایل</p>
            <p dir="ltr" className="type-body font-medium text-ink">
              {toPersianDigits(maskPhone(me.phone))}
            </p>
          </div>
          <p className="type-caption max-w-xs text-ink-muted">
            شمارهٔ موبایل شناسهٔ حساب شماست و در صفحات عمومی نمایش داده نمی‌شود.
          </p>
        </div>
        <div className="flex justify-end">
          <Button type="submit" loading={busy}>
            ذخیرهٔ تغییرات
          </Button>
        </div>
      </form>

      <section
        aria-labelledby="account-security"
        className="mt-2 flex flex-col gap-3 rounded-md border border-border bg-surface p-4"
      >
        <h2 id="account-security" className="type-h3 text-ink">
          حساب و نشست
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="type-body-sm font-medium text-ink">خروج از حساب</p>
            <p className="type-caption text-ink-muted">
              نشست این مرورگر بسته می‌شود؛ برای ورود دوباره به کد پیامکی نیاز
              دارید.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void logout()}
            loading={loggingOut}
          >
            خروج
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <div>
            <p className="type-body-sm font-medium text-ink">غیرفعال‌سازی حساب</p>
            <p className="type-caption text-ink-muted">
              این قابلیت هنوز در API پشتیبان پیاده‌سازی نشده است. تا زمان آماده
              شدن، برای غیرفعال‌سازی از پشتیبانی استفاده کنید.
            </p>
          </div>
          <Button variant="secondary" size="sm" disabled title="در نسخهٔ فعلی API موجود نیست">
            غیرفعال‌سازی
          </Button>
        </div>
      </section>
    </div>
  );
}

function maskPhone(phone: string): string {
  if (phone.length < 7) return phone;
  return `${phone.slice(0, 4)}***${phone.slice(-4)}`;
}
