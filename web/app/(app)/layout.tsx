import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { MobileBottomNav } from "@/components/layout/nav-links";
import { Container } from "@/components/layout/container";
import { getShellViewer } from "@/lib/server/shell";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user, viewer } = await getShellViewer();
  if (!user) redirect("/auth");
  if (user.status === "suspended") redirect("/suspended");
  if (user.status === "pending_profile") redirect("/onboarding");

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
