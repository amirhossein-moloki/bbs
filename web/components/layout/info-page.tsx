import { Container } from "@/components/layout/container";
import { JalaliDate } from "@/components/format/jalali-date";

export interface InfoSection {
  heading: string;
  paragraphs?: string[];
  list?: string[];
}

function sectionId(index: number) {
  return `section-${index + 1}`;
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
    <Container className="py-8 md:py-12">
      <div className="grid items-start gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
        <aside className="hidden lg:sticky lg:top-24 lg:block">
          <p className="eyebrow">در این صفحه</p>
          <nav aria-label="فهرست بخش‌ها" className="mt-4 border-t border-border">
            <ol className="flex flex-col">
              {sections.map((section, index) => (
                <li key={section.heading}>
                  <a
                    href={`#${sectionId(index)}`}
                    className="type-body-sm block border-b border-border py-2.5 text-ink-muted hover:text-ink"
                  >
                    {section.heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <article className="mx-auto flex w-full max-w-[720px] flex-col lg:mx-0">
          <header className="flex flex-col gap-3 border-b border-border pb-8">
            <p className="eyebrow">قوانین آرام</p>
            <h1 className="type-h1 text-ink">{title}</h1>
            <p className="type-lead text-ink-muted">{lead}</p>
          </header>

          <div className="flex flex-col">
            {sections.map((section, index) => (
              <section
                key={section.heading}
                id={sectionId(index)}
                aria-labelledby={`${sectionId(index)}-title`}
                className="scroll-mt-28 border-b border-border py-8 last:border-b-0"
              >
                <h2
                  id={`${sectionId(index)}-title`}
                  className="type-h3 mb-3 text-ink"
                >
                  {section.heading}
                </h2>
                <div className="flex flex-col gap-3">
                  {section.paragraphs?.map((paragraph) => (
                    <p key={paragraph} className="type-body leading-8 text-ink-muted">
                      {paragraph}
                    </p>
                  ))}
                  {section.list ? (
                    <ul className="flex list-disc flex-col gap-2 ps-5 type-body leading-7 text-ink-muted marker:text-primary/50">
                      {section.list.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </section>
            ))}
          </div>

          <footer className="flex flex-col gap-5 pt-8">
            <p className="type-caption text-ink-subtle">
              آخرین به‌روزرسانی: <JalaliDate value="2026-12-08T00:00:00Z" style="long" />
            </p>
            {children}
          </footer>
        </article>
      </div>
    </Container>
  );
}
