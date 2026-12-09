import type { Metadata } from "next";
import Link from "next/link";
import { Scale } from "lucide-react";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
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
        eyebrow="رسیدگی"
        title="اختلاف‌ها"
        description="پرونده‌های اختلاف مربوط به امانت‌های شما."
      />

      {page.data.length === 0 ? (
        <EmptyState
          icon={Scale}
          title="پروندهٔ اختلافی ندارید"
          hint="در صورت آسیب یا مفقودی کتاب، از صفحهٔ امانت می‌توانید اختلاف ثبت کنید. شرایط ثبت در صفحهٔ هر امانت نمایش داده می‌شود."
        />
      ) : (
        <ul className="mt-6 flex flex-col divide-y divide-border border-y border-border">
          {page.data.map((dispute) => (
            <li key={dispute.id}>
              <Link
                href={`/disputes/${dispute.id}`}
                className="flex flex-wrap items-center gap-3 py-4 hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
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
