import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Logo } from "@/components/layout/logo";
import { copy } from "@/lib/copy";

const columns = [
  {
    title: copy.footer.aboutTitle,
    links: [
      { href: "/books", label: "کتاب‌ها" },
      { href: "/how-it-works", label: "چطور کار می‌کند" },
    ],
  },
  {
    title: "قوانین امانت",
    links: [
      { href: "/lending-rules", label: "قوانین امانت" },
      { href: "/fund-rules", label: "صندوق جبران خسارت" },
    ],
  },
  {
    title: copy.footer.legalTitle,
    links: [
      { href: "/terms", label: "شرایط استفاده" },
      { href: "/privacy", label: "حریم خصوصی" },
    ],
  },
  {
    title: "حساب",
    links: [
      { href: "/auth", label: "ورود / ثبت‌نام" },
      { href: "/dashboard", label: "داشبورد" },
      { href: "/notifications", label: "اعلان‌ها" },
    ],
  },
];

export function SiteFooter({ authenticated = false }: { authenticated?: boolean }) {
  return (
    <footer className="bg-surface-ink text-on-ink">
      <Container>
        <div className="grid gap-10 border-b border-on-ink-border py-14 md:grid-cols-[1.6fr_repeat(4,1fr)] md:py-16">
          <div className="flex flex-col gap-4">
            <Logo inverted />
            <p className="type-body-sm max-w-xs text-on-ink-muted">
              {copy.footer.aboutText}
            </p>
            <p className="type-caption max-w-sm text-on-ink-muted/80">
              کانال پشتیبانی پس از راه‌اندازی عملیات اعلام می‌شود؛ در حال حاضر
              صفحهٔ «چطور کار می‌کند» پاسخ‌های رایج را پوشش می‌دهد.
            </p>
          </div>
          {columns.map((column) => (
            <nav
              key={column.title}
              aria-label={column.title}
              className="flex flex-col gap-2.5"
            >
              <p className="type-caption font-medium text-on-ink">{column.title}</p>
              {column.links
                .filter((link) => !(authenticated && link.href === "/auth"))
                .map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="type-body-sm text-on-ink-muted transition-colors hover:text-on-ink"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          ))}
        </div>
        <div className="flex flex-col gap-2 py-6 text-center md:flex-row md:justify-between md:text-start">
          <p className="type-caption text-on-ink-muted">{copy.footer.copyright}</p>
          <p className="type-caption text-on-ink-muted/80">
            ساخته‌شده برای کتاب‌خوان‌های تهران
          </p>
        </div>
      </Container>
    </footer>
  );
}
