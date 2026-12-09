import type { ReactNode } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { getShellViewer } from "@/lib/server/shell";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const { viewer } = await getShellViewer();
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader viewer={viewer} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter authenticated={Boolean(viewer)} />
    </div>
  );
}
