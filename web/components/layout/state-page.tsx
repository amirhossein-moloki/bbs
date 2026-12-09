import type { ReactNode } from "react";
import { Container } from "@/components/layout/container";
import { Logo } from "@/components/layout/logo";

export interface StatePageProps {
  eyebrow: string;
  code: string;
  title: string;
  description: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  asMain?: boolean;
}

export function StatePage({
  eyebrow,
  code,
  title,
  description,
  actions,
  footer,
  asMain = false,
}: StatePageProps) {
  const Root = asMain ? "main" : "div";
  return (
    <Root className="flex min-h-dvh flex-col bg-background">
      <header className="border-b border-border">
        <Container className="flex h-16 items-center">
          <Logo />
        </Container>
      </header>
      <div className="flex flex-1 items-center">
        <Container size="reading" className="py-16 md:py-24">
          <div className="mx-auto flex w-full max-w-lg flex-col">
            <p className="eyebrow">{eyebrow}</p>
            <div className="mt-4 flex items-start gap-4">
              <span
                aria-hidden
                className="type-display select-none leading-[0.8] text-border-strong"
              >
                {code}
              </span>
              <div className="flex min-w-0 flex-col gap-2 pt-1">
                <h1 className="type-h2 text-ink">{title}</h1>
                <div className="type-body leading-7 text-ink-muted">{description}</div>
              </div>
            </div>
            {footer ? <div className="mt-5">{footer}</div> : null}
            {actions ? (
              <div className="mt-8 flex flex-wrap gap-2 border-t border-border pt-6">
                {actions}
              </div>
            ) : null}
          </div>
        </Container>
      </div>
    </Root>
  );
}
