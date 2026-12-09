import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { MobileBottomNav } from "@/components/layout/nav-links";
import { Container } from "@/components/layout/container";
import { getShellViewer } from "@/lib/server/shell";
import { safeNextPath } from "@/lib/validation";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user, viewer } = await getShellViewer();
  const next = safeNextPath((await headers()).get("x-pathname"), "/dashboard");
  if (!user) {
    const jar = await cookies();
    if (jar.get("bss_rt")) {
      redirect(`/session/refresh?next=${encodeURIComponent(next)}`);
    }
    redirect(`/auth?next=${encodeURIComponent(next)}`);
  }
  if (user.status === "suspended") redirect("/suspended");
  if (user.status === "pending_profile") {
    redirect(`/onboarding?next=${encodeURIComponent(next)}`);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader viewer={viewer} />
      <main id="main" className="flex-1 py-6 pb-24 md:pb-10">
        <Container>{children}</Container>
      </main>
      <MobileBottomNav />
    </div>
  );
}
