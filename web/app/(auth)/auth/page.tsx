import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getViewer } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: "ورود یا ثبت‌نام",
  description: "ورود امن با شمارهٔ موبایل و کد یک‌بارمصرف.",
};

function safeNext(value: string | string[] | undefined): string {
  const next = Array.isArray(value) ? value[0] : value;
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/dashboard";
  return next;
}

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const viewer = await getViewer();
  if (viewer) {
    redirect(viewer.status === "pending_profile" ? `/onboarding?next=${encodeURIComponent(next)}` : next);
  }
  return <AuthForm next={next} />;
}
