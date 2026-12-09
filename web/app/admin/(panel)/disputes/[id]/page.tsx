import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { AdminDisputeActions } from "@/components/admin/admin-dispute-actions";
import { StatusBadge } from "@/components/domain/status-badge";
import { JalaliDate } from "@/components/format/jalali-date";
import { Money } from "@/components/format/money";
import { Alert } from "@/components/ui/alert";
import { AppError } from "@/lib/errors";
import { requireAdmin } from "@/lib/server/auth";
import { getAdminDispute } from "@/server/mock/admin";
import { status } from "@/lib/status";

export const metadata: Metadata = { title: "جزئیات اختلاف" };
export const dynamic = "force-dynamic";

function maskPhone(phone: string): string {
  if (phone.length < 8) return "—";
  return `${phone.slice(0, 4)}***${phone.slice(-4)}`;
}

export default async function AdminDisputeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin("disputes");
  const { id } = await params;
  let dispute;
  try {
    dispute = getAdminDispute(admin, id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  const decided =
    dispute.status === "resolved_no_action" || dispute.status === "resolved_compensated";

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/disputes" className="type-body-sm inline-flex items-center gap-1 text-ink-muted hover:text-ink">
        <ArrowRight aria-hidden className="size-4" />
        بازگشت به فهرست اختلاف‌ها
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="eyebrow">پروندهٔ اختلاف</p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="type-h1 text-ink">اختلاف {dispute.id}</h1>
            <StatusBadge meta={status.dispute(dispute.status)} />
            <StatusBadge meta={status.disputeType(dispute.type)} />
          </div>
          <p className="type-body-sm text-ink-muted">
            کتاب «{dispute.book_title}» · ثبت‌کننده: {dispute.opened_by_name} ·{" "}
            <JalaliDate value={dispute.created_at} style="datetime" />
          </p>
          <p className="type-caption text-ink-muted">
            {dispute.claimed_by_name ? `مسئول: ${dispute.claimed_by_name}` : "هنوز به کارشناسی ارجاع نشده است"}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <AdminDisputeActions
            disputeId={dispute.id}
            canClaim={dispute.can_claim}
            canDecide={dispute.can_decide}
            canPayout={dispute.can_payout}
            compensationCapIrr={dispute.compensation_cap_irr}
          />
          <Link
            href={`/admin/loans/${dispute.loan_id}`}
            className="type-caption text-primary-hover underline underline-offset-4 hover:text-ink"
          >
            مشاهدهٔ امانت مرتبط
          </Link>
        </div>
      </div>

      {dispute.decision ? (
        <Alert
          tone={dispute.decision.outcome === "compensate" ? "warning" : "success"}
          title={
            dispute.decision.outcome === "compensate"
              ? "رأی: جبران خسارت از صندوق"
              : "رأی: بدون اقدام"
          }
        >
          <p className="whitespace-pre-line">{dispute.decision.note}</p>
          {dispute.decision.compensation_amount_irr ? (
            <p className="mt-2 type-body-sm">
              مبلغ جبران: <Money irr={dispute.decision.compensation_amount_irr} />
            </p>
          ) : null}
          {dispute.decision.payout_ref ? (
            <p className="mt-1 type-caption text-ink-muted">
              پرداخت ثبت‌شده با شناسه «{dispute.decision.payout_ref}»
              {dispute.decision.payout_at ? (
                <>
                  {" "}
                  در <JalaliDate value={dispute.decision.payout_at} style="datetime" />
                </>
              ) : null}
            </p>
          ) : dispute.decision.outcome === "compensate" ? (
            <p className="mt-1 type-caption text-ink-muted">پرداخت جبران هنوز ثبت نشده است.</p>
          ) : null}
        </Alert>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <section className="flex flex-col gap-2 border-t border-border pt-4">
          <h2 className="type-label text-ink">شرح اختلاف</h2>
          <p className="type-body whitespace-pre-line text-ink-muted">{dispute.description}</p>
        </section>
        <section className="flex flex-col gap-2 border-t border-border pt-4">
          <h2 className="type-label text-ink">طرفین و سقف جبران</h2>
          <div className="flex flex-col gap-2 type-body-sm">
            <div>
              <p className="type-caption text-ink-muted">صاحب کتاب</p>
              <Link href={`/admin/users/${dispute.owner.id}`} className="text-ink hover:underline">
                {dispute.owner.display_name}
              </Link>
              <p className="type-caption text-ink" dir="ltr">
                {maskPhone(dispute.owner.phone)}
              </p>
            </div>
            <div>
              <p className="type-caption text-ink-muted">کتاب‌گیرنده</p>
              <Link href={`/admin/users/${dispute.borrower.id}`} className="text-ink hover:underline">
                {dispute.borrower.display_name}
              </Link>
              <p className="type-caption text-ink" dir="ltr">
                {maskPhone(dispute.borrower.phone)}
              </p>
            </div>
            <div className="border-t border-border pt-2">
              <p className="type-caption text-ink-muted">سقف جبران خسارت</p>
              <p className="text-ink">
                <Money irr={dispute.compensation_cap_irr} />
              </p>
            </div>
          </div>
        </section>
      </div>

      <section className="flex flex-col gap-3 border-t border-border pt-4">
        <h2 className="type-label text-ink">مدارک</h2>
        {dispute.evidence.length === 0 ? (
          <p className="type-body-sm text-ink-muted">مدرکی پیوست نشده است.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
            {dispute.evidence.map((item) => (
              <li key={item.id}>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block overflow-hidden rounded-sm border border-border bg-surface-muted"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt="مدرک اختلاف"
                    className="aspect-square w-full object-cover"
                  />
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3 border-t border-border pt-4">
        <h2 className="type-label text-ink">روند پرونده</h2>
        <ol className="relative flex flex-col gap-3 border-s border-border ps-4">
          {dispute.timeline.map((event) => (
            <li key={event.id} className="flex flex-col gap-0.5">
              <span className="type-body-sm text-ink">{event.title}</span>
              <span className="type-caption text-ink-muted">
                <JalaliDate value={event.created_at} style="datetime" />
              </span>
            </li>
          ))}
        </ol>
        {decided ? (
          <p className="type-caption text-ink-muted">
            پرونده مختومه است؛ ویرایش رأی ممکن نیست و هر تغییر جدید باید به‌صورت اصلاحیه ثبت شود.
          </p>
        ) : null}
      </section>
    </div>
  );
}
