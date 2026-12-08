import type { Metadata } from "next";
import Link from "next/link";
import { Scale } from "lucide-react";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/domain/status-badge";
import { JalaliDate } from "@/components/format/jalali-date";
import { formatJalaliDate } from "@/lib/format";
import { requireViewer } from "@/lib/server/auth";
import { listMyDisputes } from "@/server/mock/social";
import { status } from "@/lib/status";

export const metadata: Metadata = { title: "اختلاف‌ها" };
export const dynamic = "force-dynamic";

export default async function DisputesPage() {
  const user = await requireViewer();
  const page = listMyDisputes(user, { limit: 50 });

  return (
    <Container size="reading">
      <PageHeader
        title="اختلاف‌ها"
        description="پرونده‌های اختلاف مربوط به امانت‌های شما."
      />

      {page.data.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-8 text-center">
          <Scale aria-hidden className="mx-auto mb-2 size-8 text-ink-subtle" />
          <p className="type-body text-ink">پروندهٔ اختلافی ندارید.</p>
          <p className="type-caption mt-1 text-ink-muted">
            در صورت آسیب یا مفقودی کتاب، از صفحهٔ امانت می‌توانید اختلاف ثبت
            کنید. شرایط ثبت در صفحهٔ هر امانت نمایش داده می‌شود.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-md border border-border bg-surface">
          {page.data.map((dispute) => (
            <li key={dispute.id}>
              <Link
                href={`/disputes/${dispute.id}`}
                className="flex flex-wrap items-center gap-3 p-4 hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="type-body font-medium text-ink">
                      {dispute.book_title}
                    </span>
                    <StatusBadge meta={status.disputeType(dispute.type)} />
                    <StatusBadge meta={status.dispute(dispute.status)} />
                  </div>
                  <p className="type-caption mt-1 text-ink-muted">
                    طرف مقابل: {dispute.counterparty_name} · ثبت:{" "}
                    <JalaliDate value={dispute.created_at} style="short" />
                    {dispute.decided_at
                      ? ` · تصمیم: ${formatJalaliDate(dispute.decided_at, "short")}`
                      : ""}
                  </p>
                </div>
                <span className="type-body-sm text-primary-hover">جزئیات</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
