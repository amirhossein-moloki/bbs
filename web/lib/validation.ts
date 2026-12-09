import { toLatinDigits } from "@/lib/format";

export function normalizePhoneInput(raw: string): string {
  let value = toLatinDigits(raw).trim();
  value = value.replace(/[^\d+]/g, "");
  if (value.startsWith("+98")) value = "0" + value.slice(3);
  else if (value.startsWith("0098")) value = "0" + value.slice(4);
  else if (value.startsWith("98") && value.length === 12) value = "0" + value.slice(2);
  else if (value.startsWith("9") && value.length === 10) value = "0" + value;
  return value.slice(0, 11);
}

export function isValidIranMobile(raw: string): boolean {
  return /^09\d{9}$/.test(normalizePhoneInput(raw));
}

export function validateDisplayName(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length < 2) return "نام نمایشی باید حداقل ۲ کاراکتر باشد.";
  if (trimmed.length > 40) return "نام نمایشی حداکثر ۴۰ کاراکتر است.";
  if (/[<>]/.test(trimmed)) return "نام نمایشی نمی‌تواند شامل این نمادها باشد.";
  return null;
}

export function validateBio(value: string): string | null {
  if (value.trim().length > 300) return "توضیح پروفایل حداکثر ۳۰۰ کاراکتر است.";
  return null;
}

export function validateBookTitle(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "عنوان کتاب را وارد کنید.";
  if (trimmed.length > 200) return "عنوان کتاب حداکثر ۲۰۰ کاراکتر است.";
  return null;
}

export function validateBookAuthor(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "نام نویسنده را وارد کنید.";
  if (trimmed.length > 120) return "نام نویسنده حداکثر ۱۲۰ کاراکتر است.";
  return null;
}

export function validateBookDescription(value: string): string | null {
  if (value.trim().length > 1000) return "توضیحات حداکثر ۱۰۰۰ کاراکتر است.";
  return null;
}

export function validateEstimatedValue(value: string): string | null {
  if (!value.trim()) return null;
  const n = Number(toLatinDigits(value).replace(/[^\d]/g, ""));
  if (!Number.isFinite(n) || n === 0) return "ارزش تقریبی را به تومان وارد کنید.";
  if (n < 1000 || n > 500_000_000) {
    return "ارزش تقریبی باید بین ۱٬۰۰۰ و ۵۰۰٬۰۰۰٬۰۰۰ تومان باشد.";
  }
  return null;
}

export function validateMessageBody(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "متن پیام خالی است.";
  if (trimmed.length > 1000) return "پیام حداکثر ۱۰۰۰ کاراکتر است.";
  return null;
}

export function validateDisputeDescription(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length < 20) return "توضیح اختلاف باید حداقل ۲۰ کاراکتر باشد.";
  if (trimmed.length > 1500) return "توضیح اختلاف حداکثر ۱۵۰۰ کاراکتر است.";
  return null;
}

export function containsPhone(value: string): boolean {
  const digits = toLatinDigits(value).replace(/\D/g, "");
  return /09\d{9}/.test(digits) || /989\d{9}/.test(digits);
}

export function firstError(errors: Record<string, string | null>): string | null {
  for (const message of Object.values(errors)) {
    if (message) return message;
  }
  return null;
}

export function safeNextPath(
  value: string | string[] | null | undefined,
  fallback = "/dashboard",
): string {
  const next = Array.isArray(value) ? value[0] : value;
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return fallback;
  }
  return next;
}
