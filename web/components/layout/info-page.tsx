import { Container } from "@/components/layout/container";
import { JalaliDate } from "@/components/format/jalali-date";
import { PageHeader } from "@/components/layout/page-header";

export interface InfoSection {
  heading: string;
  paragraphs?: string[];
  list?: string[];
}

export function InfoPage({
  title,
  lead,
  sections,
  children,
}: {
  title: string;
  lead: string;
  sections: InfoSection[];
  children?: React.ReactNode;
}) {
  return (
    <Container size="reading" className="flex flex-col gap-8 py-10 md:py-14">
      <PageHeader title={title} description={lead} />
      <div className="flex flex-col gap-8">
        {sections.map((section) => (
          <section key={section.heading} className="flex flex-col gap-2">
            <h2 className="type-h3 text-ink">{section.heading}</h2>
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph} className="type-body text-ink-muted">
                {paragraph}
              </p>
            ))}
            {section.list ? (
              <ul className="flex list-disc flex-col gap-1.5 ps-5 type-body text-ink-muted">
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
      <p className="type-caption text-ink-subtle">
        آخرین به‌روزرسانی: <JalaliDate value="2026-12-08T00:00:00Z" style="long" />
      </p>
      {children}
    </Container>
  );
}
