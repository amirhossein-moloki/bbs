"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CodeInput } from "@/components/ui/code-input";
import { Alert } from "@/components/ui/alert";
import { apiFetch, ApiClientError, messageOf } from "@/lib/api/client";
import { copy } from "@/lib/copy";
import { toPersianDigits } from "@/lib/format";
import { isValidIranMobile, normalizePhoneInput } from "@/lib/validation";
import type { UserMe } from "@/lib/types";

interface RequestResponse {
  challenge_id: string;
  expires_in: number;
}

interface VerifyResponse {
  user: UserMe;
  onboarded: boolean;
}

export function AuthForm({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [expiresIn, setExpiresIn] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (cooldown <= 0 && expiresIn <= 0) return;
    timer.current = window.setInterval(() => {
      setCooldown((value) => Math.max(0, value - 1));
      setExpiresIn((value) => Math.max(0, value - 1));
    }, 1000);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [cooldown, expiresIn]);

  async function requestCode() {
    const normalized = normalizePhoneInput(phone);
    if (!isValidIranMobile(normalized)) {
      setPhoneError(copy.auth.invalidPhone);
      return;
    }
    setPhoneError(null);
    setError(null);
    setBusy(true);
    try {
      const result = await apiFetch<RequestResponse>("/api/v1/auth/otp/request", {
        method: "POST",
        body: { phone: normalized },
      });
      setChallengeId(result.challenge_id);
      setExpiresIn(result.expires_in);
      setCooldown(60);
      setCode("");
      setAttemptsLeft(null);
      setStep("otp");
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setError(null);
    setBusy(true);
    try {
      const result = await apiFetch<VerifyResponse>("/api/v1/auth/otp/verify", {
        method: "POST",
        body: { challenge_id: challengeId, code },
      });
      const target = result.onboarded ? next : `/onboarding?next=${encodeURIComponent(next)}`;
      router.push(target);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "AUTH_006") {
        router.push("/suspended");
        return;
      }
      setError(messageOf(err));
      if (err instanceof ApiClientError) {
        const left = err.details?.attempts_left;
        if (typeof left === "number") setAttemptsLeft(left);
        if (err.code === "AUTH_004" || err.code === "AUTH_002") {
          setCooldown(0);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5 rounded-md border border-border bg-surface p-6 shadow-card md:p-8">
      <div className="flex flex-col gap-1">
        <span className="flex size-11 items-center justify-center rounded-pill bg-primary-soft text-primary-hover">
          <Smartphone aria-hidden className="size-5" />
        </span>
        <h1 className="type-h2 mt-2 text-ink">
          {step === "phone" ? copy.auth.title : copy.auth.otpStepTitle}
        </h1>
        <p className="type-body-sm text-ink-muted">
          {step === "phone" ? copy.auth.phoneStepHint : copy.auth.otpSentTo}
        </p>
        {step === "otp" ? (
          <p dir="ltr" className="type-body font-bold text-ink">
            {toPersianDigits(normalizePhoneInput(phone))}
          </p>
        ) : null}
      </div>

      {error ? <Alert tone="danger" title="ورود انجام نشد">{error}</Alert> : null}

      {step === "phone" ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void requestCode();
          }}
        >
          <Input
            label={copy.auth.phoneLabel}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            className="text-start"
            placeholder="09123456789"
            value={phone}
            onChange={(event) => {
              setPhone(normalizePhoneInput(event.target.value));
              setPhoneError(null);
            }}
            error={phoneError ?? undefined}
            hint="شمارهٔ موبایل ایران با ۰۹ شروع می‌شود."
          />
          <Button type="submit" size="lg" loading={busy}>
            {copy.auth.sendCode}
            <ArrowLeft aria-hidden className="size-4" />
          </Button>
          <p className="type-caption text-ink-muted">{copy.auth.termsNote}</p>
        </form>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (code.length === 6) void verify();
          }}
        >
          <CodeInput
            label="کد ورود"
            value={code}
            onChange={(value) => {
              setCode(value);
              setError(null);
            }}
            onComplete={() => void verify()}
            autoFocus
            hint={
              expiresIn > 0
                ? `اعتبار کد: ${toPersianDigits(Math.ceil(expiresIn / 60))} دقیقه`
                : "اعتبار کد به پایان رسید؛ کد تازه بگیرید."
            }
          />
          {attemptsLeft !== null ? (
            <p className="type-caption text-warning">
              تلاش‌های باقی‌مانده: {toPersianDigits(attemptsLeft)}
            </p>
          ) : null}
          <Button type="submit" size="lg" loading={busy} disabled={code.length !== 6}>
            {copy.auth.verify}
          </Button>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              className="type-body-sm text-ink-muted underline underline-offset-4 hover:text-ink"
              onClick={() => {
                setStep("phone");
                setError(null);
                setCode("");
              }}
            >
              {copy.auth.changePhone}
            </button>
            <button
              type="button"
              disabled={cooldown > 0 || busy}
              className="type-body-sm text-primary-hover underline underline-offset-4 hover:text-ink disabled:text-disabled-text"
              onClick={() => void requestCode()}
            >
              {cooldown > 0
                ? `${copy.auth.resendIn} ${toPersianDigits(cooldown)} ${copy.auth.resendWait}`
                : copy.auth.resend}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-md border border-warning/30 bg-warning-soft p-3">
        <p className="type-label text-warning">{copy.auth.mockTitle}</p>
        <p className="type-caption mt-1 text-ink-muted">
          {copy.auth.mockBody} برای آزمایش خطای پیامک، از شماره‌ای استفاده کنید
          که به ۰۰۰۰ ختم می‌شود.
        </p>
      </div>
      <p className="type-caption text-ink-subtle">
        <Link href="/privacy" className="underline underline-offset-4 hover:text-ink">
          حریم خصوصی
        </Link>{" "}
        و{" "}
        <Link href="/terms" className="underline underline-offset-4 hover:text-ink">
          شرایط استفاده
        </Link>
      </p>
    </div>
  );
}
