"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CodeInput } from "@/components/ui/code-input";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { ApiClientError, apiFetch, codeOf, messageOf } from "@/lib/api/client";
import {
  isValidIranMobile,
  normalizePhoneInput,
} from "@/lib/validation";
import { toPersianDigits } from "@/lib/format";

interface Challenge {
  challenge_id: string;
  expires_in: number;
}

export function AdminAuthForm({ next }: { next?: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const devCode = process.env.NODE_ENV !== "production";

  async function requestCode() {
    setError(null);
    if (!isValidIranMobile(phone)) {
      setError("شمارهٔ موبایل معتبر وارد کنید (مثلاً ۰۹۱۲...).");
      return;
    }
    setBusy(true);
    try {
      const result = await apiFetch<Challenge>("/api/v1/admin/auth/otp/request", {
        method: "POST",
        body: { phone: normalizePhoneInput(phone) },
      });
      setChallenge(result);
      setStep("code");
      setCode("");
      toast({ title: "کد ورود ارسال شد.", tone: "success" });
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!challenge || code.length !== 6) {
      setError("کد شش‌رقمی را کامل وارد کنید.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await apiFetch("/api/v1/admin/auth/otp/verify", {
        method: "POST",
        body: { challenge_id: challenge.challenge_id, code },
      });
      router.push(next && next.startsWith("/admin") ? next : "/admin");
      router.refresh();
    } catch (err) {
      if (codeOf(err) === "AUTH_008") {
        setError("این شماره دسترسی مدیریت ندارد.");
      } else {
        setError(messageOf(err));
        if (err instanceof ApiClientError) {
          const left = err.details?.attempts_left;
          setAttemptsLeft(typeof left === "number" ? left : null);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {devCode ? (
        <Alert tone="warning" title="محیط توسعه">
          کد پیامکی در محیط توسعه با مقدار ثابت{" "}
          <span dir="ltr">{toPersianDigits("123456")}</span> پذیرفته می‌شود.
          شماره‌های کارکنان نمونه در دادهٔ آزمایشی تعریف شده‌اند.
        </Alert>
      ) : null}

      {error ? (
        <Alert tone="danger" title="ورود ناموفق">
          {error}
          {attemptsLeft !== null ? (
            <span className="mt-1 block">
              تلاش باقی‌مانده: {toPersianDigits(attemptsLeft)}
            </span>
          ) : null}
        </Alert>
      ) : null}

      {step === "phone" ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void requestCode();
          }}
        >
          <Input
            label="شمارهٔ موبایل کارمند"
            inputMode="tel"
            dir="ltr"
            autoComplete="tel"
            placeholder="09xxxxxxxxx"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
          <Button type="submit" loading={busy} className="w-full">
            دریافت کد ورود
          </Button>
        </form>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void verify();
          }}
        >
          <p className="type-body-sm text-ink-muted">
            کد شش‌رقمی ارسال‌شده به {toPersianDigits(phone)} را وارد کنید.
          </p>
          <CodeInput
            label="کد ورود"
            value={code}
            onChange={setCode}
            length={6}
            autoFocus
          />
          <Button type="submit" loading={busy} className="w-full">
            ورود به پنل مدیریت
          </Button>
          <button
            type="button"
            onClick={() => {
              setStep("phone");
              setAttemptsLeft(null);
              setError(null);
            }}
            className="type-caption text-ink-muted hover:text-ink"
          >
            تغییر شماره
          </button>
        </form>
      )}
      <p className="type-caption text-ink-subtle">
        ورود کارکنان از نشست کاربران جدا است. اگر دسترسی ندارید با مدیر سامانه
        تماس بگیرید.
      </p>
    </div>
  );
}
