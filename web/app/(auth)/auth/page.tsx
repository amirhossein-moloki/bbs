import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getViewer } from "@/lib/server/auth";
import { safeNextPath } from "@/lib/validation";

export const metadata: Metadata = {
  title: "ورود یا ثبت‌نام",
  description: "ورود امن با شمارهٔ موبایل و کد یک‌بارمصرف.",
};

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next, "/dashboard");
  const viewer = await getViewer();
  if (viewer) {
    redirect(viewer.status === "pending_profile" ? `/onboarding?next=${encodeURIComponent(next)}` : next);
  }
  return <AuthForm next={next} />;
}
