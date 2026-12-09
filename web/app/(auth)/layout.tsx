import type { ReactNode } from "react";
import { Logo } from "@/components/layout/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-surface lg:grid-cols-[1.05fr_0.95fr]">
      <aside className="relative hidden flex-col justify-between bg-surface-ink p-10 text-on-ink lg:flex xl:p-14">
        <Logo inverted />
        <div className="flex max-w-md flex-col gap-5">
          <p className="eyebrow eyebrow-on-ink">کتابخانهٔ آرام</p>
          <p className="type-display text-on-ink">کتاب‌های شهر، در دست همه.</p>
          <p className="type-body text-on-ink-muted">
            کتاب‌هایت را با هم‌شهری‌ها قسمت کن؛ با هزینهٔ ثابت و شفاف، کدهای امن
            تحویل و صندوق جبران خسارت.
          </p>
        </div>
        <p className="type-caption max-w-sm text-on-ink-muted">
          ورود امن با پیامک؛ شمارهٔ شما عمومی نمایش داده نمی‌شود و فقط در همان
          امانت، آن هم با انتخاب خودتان، به اشتراک گذاشته می‌شود.
        </p>
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header className="flex h-16 items-center border-b border-border bg-surface px-4 sm:px-8 lg:hidden">
          <Logo />
        </header>
        <main
          id="main"
          className="flex flex-1 items-start justify-center px-4 py-10 sm:px-8 md:items-center md:py-16"
        >
          <div className="w-full max-w-[420px]">{children}</div>
        </main>
        <footer className="px-4 pb-6 text-center lg:hidden">
          <p className="type-caption text-ink-subtle">
            ورود امن با پیامک؛ شمارهٔ شما عمومی نمایش داده نمی‌شود.
          </p>
        </footer>
      </div>
    </div>
  );
}
