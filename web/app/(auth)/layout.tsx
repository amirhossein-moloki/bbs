import type { ReactNode } from "react";
import { Container } from "@/components/layout/container";
import { Logo } from "@/components/layout/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface-muted">
      <header className="border-b border-border bg-surface">
        <Container size="wide" className="flex h-16 items-center">
          <Logo />
        </Container>
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-4 py-10 md:items-center md:py-16">
        <div className="w-full max-w-[480px]">{children}</div>
      </main>
      <footer className="pb-6 text-center">
        <p className="type-caption text-ink-subtle">
          ورود امن با پیامک؛ شمارهٔ شما عمومی نمایش داده نمی‌شود.
        </p>
      </footer>
    </div>
  );
}
