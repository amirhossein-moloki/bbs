import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/layout/container";
import { StatusBadge } from "@/components/domain/status-badge";
import { EvidenceUploader } from "@/components/domain/evidence-uploader";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/common/link-button";
import { Money } from "@/components/format/money";
import { JalaliDate } from "@/components/format/jalali-date";
import { AppError } from "@/lib/errors";
import { requireViewer } from "@/lib/server/auth";
import { formatJalaliDateTime } from "@/lib/format";
import { status } from "@/lib/status";
import { getDisputeDetail } from "@/server/mock/social";

export const metadata: Metadata = { title: "جزئیات اختلاف" };
export const dynamic = "force-dynamic";

export default async function DisputeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireViewer();
  let dispute;
  try {
    dispute = getDisputeDetail(user, id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
  const open = dispute.status === "open" || dispute.status === "under_review";

  return (
    <Container size="reading">
      <nav aria-label="مسیر صفحه" className="type-caption mb-4 text-ink-muted">
        <Link href="/disputes" className="hover:text-ink">
          اختلاف‌ها
        </Link>
        <span aria-hidden> / </span>
        <span className="text-ink">{dispute.book_title}</span>
      </nav>

      <div className="flex flex-col gap-6">
        <section className="rounded-md border border-border bg-surface p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="type-h2 text-ink">{dispute.book_title}</h1>
                <StatusBadge meta={status.dispute(dispute.status)} />
                <StatusBadge meta={status.disputeType(dispute.type)} />
              </div>
              <p className="type-caption mt-1 text-ink-muted">
                ثبت: {formatJalaliDateTime(dispute.created_at)} · آخرین
                به‌روزرسانی: {formatJalaliDateTime(dispute.updated_at)}
              </p>
            </div>
            <LinkButton href={`/loans/${dispute.loan_id}`} size="sm" variant="secondary">
              مشاهدهٔ امانت
            </LinkButton>
          </div>

          {dispute.decision ? (
            <Alert
              tone="success"
              title={
                dispute.decision.outcome === "compensate"
                  ? "تصمیم نهایی: جبران خسارت"
                  : "تصمیم نهایی: بدون اقدام"
              }
              className="mt-4"
            >
              <p>{dispute.decision.note}</p>
              {dispute.decision.compensation_amount_irr ? (
                <p className="mt-1">
                  مبلغ جبران:{" "}
                  <Money irr={dispute.decision.compensation_amount_irr} />
                </p>
              ) : null}
              {dispute.decided_at ? (
                <p className="type-caption mt-1">
                  تاریخ تصمیم: {formatJalaliDateTime(dispute.decided_at)}
                </p>
              ) : null}
            </Alert>
          ) : (
            <p className="type-body-sm mt-4 rounded-sm bg-surface-muted p-3 text-ink-muted">
              {dispute.status === "open"
                ? "پرونده ثبت شده و در انتظار بررسی تیم رسیدگی است."
                : "پرونده در حال بررسی است. نتیجهٔ بررسی در همین صفحه اعلام می‌شود."}
            </p>
          )}
        </section>

        <section aria-labelledby="dispute-description" className="rounded-md border border-border bg-surface p-4">
          <h2 id="dispute-description" className="type-h3 mb-2 text-ink">
            شرح اختلاف
          </h2>
          <p className="type-body whitespace-pre-line text-ink">{dispute.description}</p>
        </section>

        <section aria-labelledby="dispute-evidence" className="rounded-md border border-border bg-surface p-4">
          <h2 id="dispute-evidence" className="type-h3 mb-1 text-ink">
            مدارک
          </h2>
          <p className="type-caption mb-3 text-ink-muted">
            تصاویر ارسالی هر دو طرف. مدارک پس از اتخاذ تصمیم قابل افزودن نیستند.
          </p>
          {dispute.evidence.length === 0 ? (
            <p className="type-body-sm rounded-sm border border-dashed border-border p-4 text-ink-muted">
              هنوز مدرکی پیوست نشده است.
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {dispute.evidence.map((item) => (
                <li key={item.id}>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden rounded-sm border border-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- mock data URLs */}
                    <img
                      src={item.url}
                      alt="مدرک اختلاف"
                      className="aspect-square w-full object-cover"
                    />
                  </a>
                  <p className="type-caption mt-1 text-ink-subtle">
                    <JalaliDate value={item.created_at} style="datetime" />
                  </p>
                </li>
              ))}
            </ul>
          )}
          {dispute.can_upload_evidence ? (
            <div className="mt-4 border-t border-border pt-4">
              <EvidenceUploader
                disputeId={dispute.id}
                remaining={5 - dispute.evidence.length}
              />
            </div>
          ) : open ? (
            <p className="type-caption mt-3 text-ink-subtle">
              ظرفیت مدارک این پرونده تکمیل شده است.
            </p>
          ) : null}
        </section>

        <section aria-labelledby="dispute-timeline" className="rounded-md border border-border bg-surface p-4">
          <h2 id="dispute-timeline" className="type-h3 mb-4 text-ink">
            روند پرونده
          </h2>
          <ol className="relative flex flex-col gap-4 border-s border-border ps-4">
            {dispute.timeline.map((event) => (
              <li key={event.id} className="relative">
                <span
                  aria-hidden
                  className="absolute -start-[21px] top-1.5 size-2.5 rounded-pill border-2 border-surface bg-primary"
                />
                <p className="type-body-sm text-ink">{event.title}</p>
                <p className="type-caption text-ink-muted">
                  {formatJalaliDateTime(event.created_at)}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <p className="type-caption text-ink-subtle">
          رسیدگی و تصمیم‌گیری توسط تیم بررسی اختلاف انجام می‌شود و از این صفحه
          قابل تغییر نیست. برای پیگیری می‌توانید از صفحهٔ گفت‌وگو پیام بگذارید.
        </p>
      </div>
    </Container>
  );
}
