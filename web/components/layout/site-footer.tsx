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

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface-muted">
      <Container className="grid gap-8 py-10 md:grid-cols-[1.4fr_repeat(4,1fr)] md:py-12">
        <div className="flex flex-col gap-3">
          <Logo showTagline />
          <p className="type-body-sm max-w-xs text-ink-muted">
            {copy.footer.aboutText}
          </p>
          <p className="type-caption text-ink-subtle">
            کانال پشتیبانی پس از راه‌اندازی عملیات اعلام می‌شود؛ در حال حاضر
            صفحهٔ «چطور کار می‌کند» پاسخ‌های رایج را پوشش می‌دهد.
          </p>
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title} className="flex flex-col gap-2">
            <p className="type-label text-ink">{column.title}</p>
            {column.links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="type-body-sm text-ink-muted hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        ))}
      </Container>
      <div className="border-t border-border">
        <Container className="flex flex-col gap-1 py-4 text-center md:flex-row md:justify-between md:text-start">
          <p className="type-caption text-ink-muted">
            {copy.footer.copyright}
          </p>
          <p className="type-caption text-ink-subtle">
            ساخته‌شده برای کتاب‌خوان‌های تهران
          </p>
        </Container>
      </div>
    </footer>
  );
}
